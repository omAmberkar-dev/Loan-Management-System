"""Drop-down lists read from SAP. Calls the OData service named in app/integrations/sap/services.py through the
transport and returns code and description pairs. Stores nothing: every call asks SAP."""

from urllib.parse import quote

from app.core.config import settings
from app.integrations.sap.services import LookupService, get_lookup_service
from app.integrations.sap.transport import SapUnreachable, get_transport
from app.schemas.lookups import LookupItem, LookupResponse
from app.services.sap_service import _basic_auth_header
from app.utils.errors import NotFoundError, ServiceUnavailableError, UpstreamUnavailableError

MAX_ROWS = 1000


def _url(service: LookupService) -> str:
    # $select keeps the answer small, and sap-client picks the SAP client. Property names never come from the caller.
    parts = [
        f"$select={service.code},{service.description}",
        f"$top={MAX_ROWS}",
        f"sap-client={settings.sap_client}",
    ]
    if service.odata == "v2":
        parts.append("$format=json")
    if service.filter:
        parts.append(f"$filter={quote(service.filter)}")
    return f"{settings.sap_base_url.rstrip('/')}{service.path}?{'&'.join(parts)}"


def _rows(service: LookupService, body: dict) -> list[dict]:
    if service.odata == "v4":
        return body.get("value", [])
    data = body.get("d", {})
    return data.get("results", []) if isinstance(data, dict) else []


async def get_lookup(name: str, user_email: str | None = None) -> LookupResponse:
    service = get_lookup_service(name)
    if service is None:
        raise NotFoundError("That list is not set up yet.")
    transport = get_transport()
    if transport.mode != "bridge" and not settings.sap_base_url:
        raise ServiceUnavailableError("SAP is not set up for this environment.")

    try:
        response = await transport.send(
            "GET", _url(service), headers=_basic_auth_header(), timeout=settings.sap_timeout_seconds,
            user_email=user_email,
        )
    except SapUnreachable as err:
        raise UpstreamUnavailableError(err.reason) from err
    if response.status_code != 200:
        raise UpstreamUnavailableError("SAP could not return this list.")

    try:
        rows = _rows(service, response.json())
    except ValueError as err:
        raise UpstreamUnavailableError("SAP returned an answer that could not be read.") from err

    items = [
        LookupItem(code=str(r.get(service.code, "")).strip(), desc=str(r.get(service.description, "")).strip())
        for r in rows
        if str(r.get(service.code, "")).strip()
    ]
    items.sort(key=lambda i: i.code)
    return LookupResponse(items=items)
