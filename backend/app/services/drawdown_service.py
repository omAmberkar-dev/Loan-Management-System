"""Drawdowns. Stores nothing: a drawdown is a row of the SAP loan service (entity Drawdowns, table ZFS_LMSW_T026).

SAP owns the process (loan.py). The maker's Create is one POST (SAP saves it as Draft; it takes its sanction's product type
and currency), then SAP's submit action. Edit is one PATCH of a Draft or Pushed back row, then submit again. The checker's
Approve is SAP's approve action: SAP checks maker-checker and the sanction's limit, creates the loan under the sanction's
facility and records its number; this service then settles the loan. Push back is SAP's pushBack action. Each write is one
CSRF fetch, then one call that is never retried.
"""

from urllib.parse import quote

from app.integrations.sap import endpoints as ep, instrument, loan
from app.integrations.sap.transport import SapUnreachable
from app.schemas.drawdowns import (
    DrawdownApproveItem,
    DrawdownApproveResult,
    DrawdownCreateRequest,
    DrawdownCreateResponse,
    DrawdownForm,
    DrawdownRow,
)
from app.services.sap_odata import _act, _read, _refusal, _unreachable, _write, sap_message
from app.utils.errors import BadRequestError, UpstreamUnavailableError


def _json(response) -> dict:
    try:
        data = response.json()
    except ValueError:
        return {}
    return data if isinstance(data, dict) else {}


def _etag(response, data: dict) -> str:
    return str(data.get("@odata.etag") or response.headers.get("etag") or "")


async def _get(target: str, suffix: str, user_email: str | None, what: str) -> tuple[dict, str]:
    """One row of the loan service and its ETag. A missing row is the user's to fix; other failures are SAP's."""
    try:
        response = await _read(target, suffix, "", user_email)
    except SapUnreachable as err:
        raise UpstreamUnavailableError(err.reason) from err
    if response.status_code == 404:
        raise BadRequestError(f"{what} was not found in SAP.")
    if response.status_code != 200:
        raise _refusal(response, f"SAP did not return {what} (HTTP {response.status_code}).")
    data = _json(response)
    return data, _etag(response, data)


async def _find(drawdown_id: str, user_email: str | None) -> tuple[dict, str]:
    """One drawdown row and its ETag, found by its ID alone."""
    expr = quote(f"DrawdownId eq '{drawdown_id.replace(chr(39), chr(39) * 2)}'", safe="'")
    try:
        response = await _read(ep.DRAWDOWNS, "", f"&$top=2&$filter={expr}", user_email)
    except SapUnreachable as err:
        raise UpstreamUnavailableError(err.reason) from err
    if response.status_code != 200:
        raise _refusal(response, f"SAP did not return drawdown {drawdown_id} (HTTP {response.status_code}).")
    rows = [r for r in _json(response).get("value", []) if isinstance(r, dict)]
    if not rows:
        raise BadRequestError(f"Drawdown {drawdown_id} was not found in SAP.")
    if len(rows) > 1:
        raise BadRequestError(f"Drawdown {drawdown_id} exists in more than one company code. Open it from the list.")
    return rows[0], str(rows[0].get("@odata.etag", ""))


async def _submit(key: str, drawdown_id: str, maker: str, etag: str, user_email: str | None) -> dict:
    """SAP's submit action: Draft or Pushed back becomes Submitted. Returns the row SAP answers with."""
    try:
        done = await _act(ep.DRAWDOWNS, key, "submit", loan.actor(maker), user_email, if_match=etag or "*")
    except SapUnreachable as err:
        raise UpstreamUnavailableError(
            f"Drawdown {drawdown_id} is saved in SAP, but submitting it did not finish: {err.reason} "
            "Check its status before submitting again."
        ) from err
    if not 200 <= done.status_code < 300:
        raise BadRequestError(
            f"Drawdown {drawdown_id} is saved in SAP as a draft, but SAP did not submit it: "
            + sap_message(done.content, f"HTTP {done.status_code}") + " Edit it and save to submit it again."
        )
    return _json(done)


async def create_drawdown(body: DrawdownCreateRequest, user_email: str | None = None, *, maker: str = "") -> DrawdownCreateResponse:
    """The maker's save: the sanction is read for its product type and currency, one POST (Draft), then submit."""
    maker = maker or (user_email or "")
    sanction, _ = await _get(ep.SANCTIONS, loan.key_suffix(body.company_code, body.sanction_id), user_email, f"Sanction {body.sanction_id}")
    if loan.status_name(sanction.get("Status")) != "approved":
        raise BadRequestError(f"Sanction {body.sanction_id} is not approved. A drawdown needs an approved sanction.")
    row = loan.build_drawdown_row(
        body, currency=str(sanction.get("Currency") or ""), product_type=str(sanction.get("ProductType") or ""), created_by=maker,
    )
    try:
        response = await _write(ep.DRAWDOWNS, "POST", "", row, user_email)
    except SapUnreachable as err:
        raise _unreachable(
            err, "saved the drawdown", f"check the drawdowns of sanction {body.sanction_id} before saving it again."
        ) from err
    if response.status_code not in (200, 201):
        raise _refusal(response, f"SAP did not save the drawdown (HTTP {response.status_code}).")
    saved = _json(response)
    drawdown_id = str(saved.get("DrawdownId", "")).strip()
    company = str(saved.get("CompanyCode") or row["CompanyCode"]).strip()
    if not drawdown_id:
        raise UpstreamUnavailableError(
            f"SAP answered without a drawdown ID. Check the drawdowns of sanction {body.sanction_id} before saving it again."
        )
    await _submit(loan.drawdown_key_suffix(company, drawdown_id), drawdown_id, maker, _etag(response, saved), user_email)
    return DrawdownCreateResponse(drawdown_id=drawdown_id, company_code=company)


async def get_drawdown(drawdown_id: str, user_email: str | None = None) -> DrawdownForm:
    """One saved drawdown in the form's shape, for Edit."""
    row, _ = await _find(drawdown_id, user_email)
    return DrawdownForm(**loan.drawdown_draft_of(row))


async def update_drawdown(
    drawdown_id: str, body: DrawdownCreateRequest, user_email: str | None = None, *, maker: str = ""
) -> DrawdownRow:
    """The maker's edit of a Draft or Pushed back drawdown: one PATCH with its ETag, then submit again."""
    maker = maker or (user_email or "")
    row, etag = await _find(drawdown_id, user_email)
    company = str(row.get("CompanyCode", "")).strip()
    key = loan.drawdown_key_suffix(company, drawdown_id)
    try:
        patched = await _write(ep.DRAWDOWNS, "PATCH", key, loan.build_drawdown_update(body), user_email, if_match=etag or "*")
    except SapUnreachable as err:
        raise _unreachable(err, "saved the change", f"open drawdown {drawdown_id} again before saving it.") from err
    if not 200 <= patched.status_code < 300:
        if patched.status_code == 412:
            raise BadRequestError(f"Drawdown {drawdown_id} was changed by someone else. Open it again and redo your change.")
        raise _refusal(patched, f"SAP did not save the change (HTTP {patched.status_code}).")
    data = _json(patched)
    etag = _etag(patched, data)
    if not etag:
        _, etag = await _get(ep.DRAWDOWNS, key, user_email, f"Drawdown {drawdown_id}")
    submitted = await _submit(key, drawdown_id, maker, etag, user_email)
    return DrawdownRow(**loan.read_drawdown(submitted or (await _get(ep.DRAWDOWNS, key, user_email, f"Drawdown {drawdown_id}"))[0]))


async def push_back_drawdown(drawdown_id: str, remarks: str, user_email: str | None = None, *, checker: str = "") -> DrawdownRow:
    """The checker sends a Submitted drawdown back to the maker, with the reason (SAP's pushBack action)."""
    row, etag = await _find(drawdown_id, user_email)
    key = loan.drawdown_key_suffix(str(row.get("CompanyCode", "")).strip(), drawdown_id)
    try:
        done = await _act(ep.DRAWDOWNS, key, "pushBack", loan.actor(checker or (user_email or ""), remarks), user_email, if_match=etag or "*")
    except SapUnreachable as err:
        raise _unreachable(err, "pushed it back", f"check the status of drawdown {drawdown_id} before trying again.") from err
    if not 200 <= done.status_code < 300:
        raise _refusal(done, f"SAP did not push the drawdown back (HTTP {done.status_code}).")
    return DrawdownRow(**loan.read_drawdown(_json(done) or (await _get(ep.DRAWDOWNS, key, user_email, f"Drawdown {drawdown_id}"))[0]))


async def approve_drawdowns(
    items: list[DrawdownApproveItem], user_email: str | None = None, *, checker: str = ""
) -> list[DrawdownApproveResult]:
    """The checker's approval of each submitted drawdown: SAP's approve action checks maker-checker and the limit, creates
    the loan and records its number. Then the loan is settled. An already approved drawdown is returned as it is."""
    checker = checker or (user_email or "")
    results: list[DrawdownApproveResult] = []
    for item in items:
        company = item.company_code
        key = loan.drawdown_key_suffix(company, item.drawdown_id)
        row, etag = await _get(ep.DRAWDOWNS, key, user_email, f"Drawdown {item.drawdown_id}")
        if loan.status_name(row.get("Status")) == "approved":
            results.append(DrawdownApproveResult(
                drawdown_id=item.drawdown_id, company_code=company,
                loan_number=str(row.get("DealNumber", "")).strip(), already_approved=True,
            ))
            continue
        try:
            done = await _act(ep.DRAWDOWNS, key, "approve", loan.actor(checker), user_email, if_match=etag or "*")
        except SapUnreachable as err:
            raise _unreachable(
                err, "approved it and created the loan",
                f"check drawdown {item.drawdown_id} in company code {company} before approving again.",
            ) from err
        if not 200 <= done.status_code < 300:
            raise _refusal(done, f"SAP did not approve drawdown {item.drawdown_id} (HTTP {done.status_code}).")
        approved = _json(done) or (await _get(ep.DRAWDOWNS, key, user_email, f"Drawdown {item.drawdown_id}"))[0]
        number = str(approved.get("DealNumber", "")).strip()
        if loan.status_name(approved.get("Status")) != "approved" or not number:
            raise UpstreamUnavailableError(
                f"SAP answered, but drawdown {item.drawdown_id} is {loan.stage_name(approved.get('Status')).lower()} "
                "and has no loan. Check it in SAP before approving again."
            )
        try:
            settled = await _write(ep.INSTRUMENT, "POST", instrument.settle_suffix(company, number), {}, user_email)
        except SapUnreachable as err:
            raise UpstreamUnavailableError(
                f"Loan {number} was created and the drawdown approved, but settling it did not finish: {err.reason}"
            ) from err
        if not 200 <= settled.status_code < 300:
            raise UpstreamUnavailableError(
                f"Loan {number} was created and the drawdown approved, but SAP did not settle it: "
                + sap_message(settled.content, f"HTTP {settled.status_code}")
            )
        results.append(DrawdownApproveResult(drawdown_id=item.drawdown_id, company_code=company, loan_number=number))
    return results
