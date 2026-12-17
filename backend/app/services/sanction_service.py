"""Sanctions. Stores nothing: a sanction is a row of the SAP loan service (entity Sanctions, table ZFS_LMSW_T025).

SAP owns the process (loan.py). The maker's Create is one POST (SAP saves it as Draft), then SAP's submit action (Submitted:
pending for a checker). Edit is one PATCH of a Draft or Pushed back row, then submit again. The checker's Approve is SAP's
approve action: SAP checks maker-checker, creates the Facility and records its number; this service then settles the
facility. Push back is SAP's pushBack action. Each write is one CSRF fetch, then one call that is never retried: a blind
second POST after a timeout could create a second row or a second facility.
"""

from urllib.parse import quote

from app.integrations.sap import endpoints as ep, facility, loan
from app.integrations.sap.transport import SapUnreachable
from app.schemas.drawdowns import DrawdownRow
from app.schemas.sanctions import (
    SanctionApproveItem,
    SanctionApproveResult,
    SanctionCreateRequest,
    SanctionCreateResponse,
    SanctionForm,
    SanctionRow,
)
from app.services.sap_odata import _act, _read, _refusal, _unreachable, _write, sap_codes, sap_message
from app.utils.errors import BadRequestError, UpstreamUnavailableError


def _json(response) -> dict:
    try:
        data = response.json()
    except ValueError:
        return {}
    return data if isinstance(data, dict) else {}


def _etag(response, data: dict) -> str:
    return str(data.get("@odata.etag") or response.headers.get("etag") or "")


async def _submit(key: str, sanction_id: str, maker: str, etag: str, user_email: str | None) -> dict:
    """SAP's submit action: Draft or Pushed back becomes Submitted. Returns the row SAP answers with."""
    try:
        done = await _act(ep.SANCTIONS, key, "submit", loan.actor(maker), user_email, if_match=etag or "*")
    except SapUnreachable as err:
        raise UpstreamUnavailableError(
            f"Sanction {sanction_id} is saved in SAP, but submitting it did not finish: {err.reason} "
            "Check its status before submitting again."
        ) from err
    if not 200 <= done.status_code < 300:
        raise BadRequestError(
            f"Sanction {sanction_id} is saved in SAP as a draft, but SAP did not submit it: "
            + sap_message(done.content, f"HTTP {done.status_code}") + " Edit it and save to submit it again."
        )
    return _json(done)


async def create_sanction(body: SanctionCreateRequest, user_email: str | None = None, *, maker: str = "") -> SanctionCreateResponse:
    """The maker's save: one POST (SAP saves it as Draft), then submit, so it waits for a checker. No facility yet."""
    maker = maker or (user_email or "")
    row = loan.build_row(body, created_by=maker)
    try:
        response = await _write(ep.SANCTIONS, "POST", "", row, user_email)
    except SapUnreachable as err:
        raise _unreachable(
            err, "saved the sanction",
            f"check the sanctions of customer {body.customer_id} in company code {body.company_code} before saving it again.",
        ) from err
    if response.status_code not in (200, 201):
        raise _refusal(response, f"SAP did not save the sanction (HTTP {response.status_code}).")
    saved = _json(response)
    sanction_id = str(saved.get("SanctionId", "")).strip()
    company = str(saved.get("CompanyCode") or row["CompanyCode"]).strip()
    if not sanction_id:
        raise UpstreamUnavailableError(
            f"SAP answered without a sanction ID. Check the sanctions of customer {body.customer_id} in company code "
            f"{body.company_code} before saving it again."
        )
    await _submit(loan.key_suffix(company, sanction_id), sanction_id, maker, _etag(response, saved), user_email)
    return SanctionCreateResponse(sanction_id=sanction_id, company_code=company, messages=[])


_SANCTION_RANGES = (("CustomerId", "customerFrom", "customerTo"), ("SanctionId", "sanctionFrom", "sanctionTo"))


def _filter(filters: dict[str, str], ranges=_SANCTION_RANGES) -> str:
    """The list's $filter, from the screen's filter. Values are quoted for OData; blanks are ignored."""
    q = lambda v: "'" + v.replace("'", "''") + "'"  # noqa: E731
    parts = []
    codes = loan.STATUS_CODES.get(filters.get("status", ""), ())
    if codes:
        parts.append("(" + " or ".join(f"Status eq {q(c)}" for c in codes) + ")")
    for prop, low, high in ranges:
        if filters.get(low, "").strip():
            parts.append(f"{prop} ge {q(filters[low].strip())}")
        if filters.get(high, "").strip():
            parts.append(f"{prop} le {q(filters[high].strip())}")
    return " and ".join(parts)


LIST_ROWS = 500


async def list_sanctions(filters: dict[str, str], user_email: str | None = None) -> list[SanctionRow]:
    query = f"&$top={LIST_ROWS}&$orderby=LastChangedAt%20desc"
    if expr := _filter(filters):
        query += "&$filter=" + quote(expr, safe="'(),")
    try:
        response = await _read(ep.SANCTIONS, "", query, user_email)
    except SapUnreachable as err:
        raise UpstreamUnavailableError(err.reason) from err
    if response.status_code != 200:
        raise _refusal(response, f"SAP did not return the sanctions (HTTP {response.status_code}).")
    try:
        rows = response.json().get("value", [])
    except ValueError:
        rows = []
    return [SanctionRow(**loan.read_row(r)) for r in rows if isinstance(r, dict)]


async def _find(sanction_id: str, user_email: str | None, company_code: str = "") -> tuple[dict, str]:
    """One sanction row and its ETag. Without the company code it is found by its ID alone."""
    try:
        if company_code:
            response = await _read(ep.SANCTIONS, loan.key_suffix(company_code, sanction_id), "", user_email)
        else:
            expr = quote(f"SanctionId eq '{sanction_id.replace(chr(39), chr(39) * 2)}'", safe="'")
            response = await _read(ep.SANCTIONS, "", f"&$top=2&$filter={expr}", user_email)
    except SapUnreachable as err:
        raise UpstreamUnavailableError(err.reason) from err
    if response.status_code == 404:
        raise BadRequestError(f"Sanction {sanction_id} was not found in SAP.")
    if response.status_code != 200:
        raise _refusal(response, f"SAP did not return sanction {sanction_id} (HTTP {response.status_code}).")
    data = _json(response)
    if not company_code:
        rows = [r for r in data.get("value", []) if isinstance(r, dict)]
        if not rows:
            raise BadRequestError(f"Sanction {sanction_id} was not found in SAP.")
        if len(rows) > 1:
            raise BadRequestError(f"Sanction {sanction_id} exists in more than one company code. Open it from the list.")
        data = rows[0]
    return data, _etag(response, data)


async def get_sanction(sanction_id: str, user_email: str | None = None) -> SanctionForm:
    """One saved sanction in the form's shape, for Edit."""
    row, _ = await _find(sanction_id, user_email)
    return SanctionForm(**loan.draft_of(row))


async def update_sanction(
    sanction_id: str, body: SanctionCreateRequest, user_email: str | None = None, *, maker: str = ""
) -> SanctionRow:
    """The maker's edit of a Draft or Pushed back sanction: one PATCH with its ETag, then submit again.
    SAP refuses the edit in any other status, and the fields fixed at create."""
    maker = maker or (user_email or "")
    row, etag = await _find(sanction_id, user_email)
    company = str(row.get("CompanyCode", "")).strip()
    key = loan.key_suffix(company, sanction_id)
    try:
        patched = await _write(ep.SANCTIONS, "PATCH", key, loan.build_update(body), user_email, if_match=etag or "*")
    except SapUnreachable as err:
        raise _unreachable(err, "saved the change", f"open sanction {sanction_id} again before saving it.") from err
    if not 200 <= patched.status_code < 300:
        if patched.status_code == 412:
            raise BadRequestError(f"Sanction {sanction_id} was changed by someone else. Open it again and redo your change.")
        raise _refusal(patched, f"SAP did not save the change (HTTP {patched.status_code}).")
    data = _json(patched)
    etag = _etag(patched, data)
    if not etag:  # SAP answered 204: read the row again for its new ETag
        _, etag = await _find(sanction_id, user_email, company)
    submitted = await _submit(key, sanction_id, maker, etag, user_email)
    return SanctionRow(**loan.read_row(submitted or (await _find(sanction_id, user_email, company))[0]))


async def push_back_sanction(sanction_id: str, remarks: str, user_email: str | None = None, *, checker: str = "") -> SanctionRow:
    """The checker sends a Submitted sanction back to the maker, with the reason (SAP's pushBack action)."""
    row, etag = await _find(sanction_id, user_email)
    company = str(row.get("CompanyCode", "")).strip()
    try:
        done = await _act(
            ep.SANCTIONS, loan.key_suffix(company, sanction_id), "pushBack",
            loan.actor(checker or (user_email or ""), remarks), user_email, if_match=etag or "*",
        )
    except SapUnreachable as err:
        raise _unreachable(err, "pushed it back", f"check the status of sanction {sanction_id} before trying again.") from err
    if not 200 <= done.status_code < 300:
        raise _refusal(done, f"SAP did not push the sanction back (HTTP {done.status_code}).")
    return SanctionRow(**loan.read_row(_json(done) or (await _find(sanction_id, user_email, company))[0]))


async def _settle(company: str, number: str, user_email: str | None) -> str:
    """Settle the facility SAP made at approval. Returns SAP's activity category (20 once settled)."""
    try:
        settled = await _write(ep.FACILITY, "POST", facility.settle_suffix(company, number), {}, user_email)
    except SapUnreachable as err:
        raise UpstreamUnavailableError(
            f"Facility {number} was created and the sanction approved, but settling it did not finish: {err.reason}"
        ) from err
    if 200 <= settled.status_code < 300:
        return str(_json(settled).get("ActivityCategory", "")).strip()
    if facility.ALREADY_SETTLED in sap_codes(settled.content):
        return ""
    raise UpstreamUnavailableError(
        f"Facility {number} was created and the sanction approved, but SAP did not settle it: "
        + sap_message(settled.content, f"HTTP {settled.status_code}")
    )


async def approve_sanctions(
    items: list[SanctionApproveItem], user_email: str | None = None, *, checker: str = ""
) -> list[SanctionApproveResult]:
    """The checker's approval of each submitted sanction: SAP's approve action checks maker-checker, creates the
    Facility and records its number. Then the facility is settled. An already approved sanction is returned as it is."""
    checker = checker or (user_email or "")
    results: list[SanctionApproveResult] = []
    for item in items:
        company = item.company_code
        key = loan.key_suffix(company, item.sanction_id)
        row, etag = await _find(item.sanction_id, user_email, company)
        if loan.status_name(row.get("Status")) == "approved":
            results.append(SanctionApproveResult(
                sanction_id=item.sanction_id, company_code=company,
                facility_number=str(row.get("DealNumber", "")).strip(), already_settled=True,
            ))
            continue
        try:
            done = await _act(ep.SANCTIONS, key, "approve", loan.actor(checker), user_email, if_match=etag or "*")
        except SapUnreachable as err:
            raise _unreachable(
                err, "approved it and created the facility",
                f"check sanction {item.sanction_id} in company code {company} before approving again.",
            ) from err
        if not 200 <= done.status_code < 300:
            raise _refusal(done, f"SAP did not approve sanction {item.sanction_id} (HTTP {done.status_code}).")
        approved = _json(done) or (await _find(item.sanction_id, user_email, company))[0]
        number = str(approved.get("DealNumber", "")).strip()
        if loan.status_name(approved.get("Status")) != "approved" or not number:
            raise UpstreamUnavailableError(
                f"SAP answered, but sanction {item.sanction_id} is {loan.stage_name(approved.get('Status')).lower()} "
                "and has no facility. Check it in SAP before approving again."
            )
        category = await _settle(company, number, user_email)
        results.append(SanctionApproveResult(
            sanction_id=item.sanction_id, company_code=company, facility_number=number, activity_category=category,
        ))
    return results


_DRAWDOWN_RANGES = (("SanctionId", "sanctionFrom", "sanctionTo"), ("DrawdownId", "drawdownFrom", "drawdownTo"))


async def list_drawdowns(filters: dict[str, str], user_email: str | None = None) -> list[DrawdownRow]:
    """The drawdowns saved in the SAP loan service, newest change first."""
    query = f"&$top={LIST_ROWS}&$orderby=LastChangedAt%20desc"
    if expr := _filter(filters, _DRAWDOWN_RANGES):
        query += "&$filter=" + quote(expr, safe="'(),")
    try:
        response = await _read(ep.DRAWDOWNS, "", query, user_email)
    except SapUnreachable as err:
        raise UpstreamUnavailableError(err.reason) from err
    if response.status_code != 200:
        raise _refusal(response, f"SAP did not return the drawdowns (HTTP {response.status_code}).")
    try:
        rows = response.json().get("value", [])
    except ValueError:
        rows = []
    return [DrawdownRow(**loan.read_drawdown(r)) for r in rows if isinstance(r, dict)]
