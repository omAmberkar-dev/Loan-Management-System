"""Drop-down lists read from SAP. Calls the OData service named in app/integrations/sap/services.py through the
transport and returns code and description pairs. Stores nothing: every call asks SAP."""

from urllib.parse import quote

from app.core.config import settings
from app.integrations.sap.services import LookupService, get_lookup_service
from app.integrations.sap.transport import SapUnreachable, get_transport
from app.schemas.lookups import LookupItem, LookupResponse
from app.services.sap_odata import route_of
from app.services.sap_service import _basic_auth_header
from app.utils.errors import NotFoundError, ServiceUnavailableError, UpstreamUnavailableError

PAGE_ROWS = 1000  # rows asked for in one SAP call
MAX_PAGES = 50  # a safety stop: 50,000 rows at most in one list


def _search_filter(service: LookupService, search: str) -> str:
    """The OData $filter for a search: any searchable property contains the text. Quotes are doubled, never trusted."""
    text = search.replace("'", "''")
    clauses = [f"contains({prop},'{text}')" for prop in service.searchable]
    return " or ".join(clauses)


def _url(service: LookupService, route: str, skip: int, search: str = "") -> str:
    # $select keeps the answer small, and sap-client picks the SAP client. Property names never come from the caller.
    parts = [
        f"$select={service.code},{service.description}",
        f"$top={PAGE_ROWS}",
        f"$skip={skip}",
        f"sap-client={settings.sap_client}",
    ]
    if service.odata == "v2":
        parts.append("$format=json")
    filters = [f"({service.filter})"] if service.filter else []
    if search and service.searchable:
        filters.append(f"({_search_filter(service, search)})")
    if filters:
        parts.append(f"$filter={quote(' and '.join(filters))}")
    return f"{settings.sap_base_url.rstrip('/')}{route}?{'&'.join(parts)}"


def _rows(service: LookupService, body: dict) -> list[dict]:
    if service.odata == "v4":
        return body.get("value", [])
    data = body.get("d", {})
    return data.get("results", []) if isinstance(data, dict) else []


async def _read_all(service: LookupService, search: str, user_email: str | None) -> list[dict]:
    """Every row SAP holds for the list (or matching the search), read a page at a time."""
    transport = get_transport()
    route = await route_of(service.epid, user_email)  # the list's address, from the endpoint map in SAP
    rows: list[dict] = []
    for page in range(MAX_PAGES):
        try:
            response = await transport.send(
                "GET", _url(service, route, page * PAGE_ROWS, search), headers=_basic_auth_header(),
                timeout=settings.sap_timeout_seconds, user_email=user_email,
            )
        except SapUnreachable as err:
            raise UpstreamUnavailableError(err.reason) from err
        if response.status_code != 200:
            raise UpstreamUnavailableError("SAP could not return this list.")
        try:
            batch = _rows(service, response.json())
        except ValueError as err:
            raise UpstreamUnavailableError("SAP returned an answer that could not be read.") from err
        rows.extend(batch)
        if len(batch) < PAGE_ROWS:
            return rows
    raise UpstreamUnavailableError(f"This list is longer than {MAX_PAGES * PAGE_ROWS} rows. Type more to narrow it.")


async def get_lookup(name: str, user_email: str | None = None, search: str = "") -> LookupResponse:
    service = get_lookup_service(name)
    if service is None:
        raise NotFoundError("That list is not set up yet.")
    transport = get_transport()
    if transport.mode != "bridge" and not settings.sap_base_url:
        raise ServiceUnavailableError("SAP is not set up for this environment.")

    rows = await _read_all(service, search.strip(), user_email)
    items = [
        LookupItem(code=str(r.get(service.code, "")).strip(), desc=str(r.get(service.description, "")).strip())
        for r in rows
        if str(r.get(service.code, "")).strip()
    ]
    items.sort(key=lambda i: i.code)
    return LookupResponse(items=items)
