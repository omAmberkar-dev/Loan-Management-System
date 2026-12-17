"""The endpoint map: every OData and external address the application uses, kept in SAP (table ZFS_LMSW_T010, service
ENDPOINT). Stores nothing. Admin only: the checks of who may change an address belong to the caller (the controller).

Each write is one CSRF fetch, then one call that is never retried. An edit or a delete carries the row's ETag, so a row
somebody else changed meanwhile is refused by SAP instead of overwritten.
"""

from app.integrations.sap import endpoint_map as em
from app.integrations.sap import endpoints as ep
from app.integrations.sap.transport import SapUnreachable
from app.schemas.endpoints import EndpointCreateRequest, EndpointDeleteRequest, EndpointRow, EndpointUpdateRequest, MissingEndpoint
from app.services.sap_odata import _read, _refusal, _write
from app.utils.errors import BadRequestError, ConflictError, UpstreamUnavailableError

LIST_ROWS = 500


def missing_endpoints(rows: list[EndpointRow]) -> list[MissingEndpoint]:
    """The addresses the backend uses that the map does not hold yet, so the admin page can offer to add them."""
    have = {r.endpoint_id for r in rows}
    return [MissingEndpoint(endpoint_id=i, route=r, purpose=ep.PURPOSE[i]) for i, r in ep.DEFAULTS.items() if i not in have]


async def list_endpoints(user_email: str | None = None) -> list[EndpointRow]:
    try:
        response = await _read(em.MAP_ROUTE, "", f"&$top={LIST_ROWS}&$orderby=EndpointId", user_email)
    except SapUnreachable as err:
        raise UpstreamUnavailableError(err.reason) from err
    if response.status_code != 200:
        raise _refusal(response, f"SAP did not return the endpoints (HTTP {response.status_code}).")
    try:
        rows = response.json().get("value", [])
    except ValueError:
        rows = []
    return [EndpointRow(**em.read_row(r)) for r in rows if isinstance(r, dict)]


def _changed(response, fallback: str):
    """412 is SAP saying the row changed since it was read; anything else is its own refusal."""
    if response.status_code in (409, 412):
        return ConflictError("This address was changed by someone else. Reload the list and try again.")
    return _refusal(response, fallback)


async def create_endpoint(body: EndpointCreateRequest, user_email: str | None = None) -> EndpointRow:
    row = {"EndpointId": body.endpoint_id, "Route": body.route.strip(), "IsActive": body.is_active}
    try:
        response = await _write(em.MAP_ROUTE, "POST", "", row, user_email)
    except SapUnreachable as err:
        raise UpstreamUnavailableError(
            f"{err.reason} SAP may still have saved the endpoint: check the list for {body.endpoint_id} before adding it again."
        ) from err
    if response.status_code == 409:
        raise BadRequestError(f"An endpoint with the id {body.endpoint_id} already exists.")
    if response.status_code not in (200, 201):
        raise _refusal(response, f"SAP did not save the endpoint (HTTP {response.status_code}).")
    try:
        return EndpointRow(**em.read_row(response.json()))
    except ValueError:
        return EndpointRow(**em.read_row({**row}))


async def update_endpoint(endpoint_id: str, body: EndpointUpdateRequest, user_email: str | None = None) -> EndpointRow:
    fields = {"Route": body.route.strip(), "IsActive": body.is_active}
    try:
        response = await _write(em.MAP_ROUTE, "PATCH", em.key_suffix(endpoint_id), fields, user_email, if_match=body.version)
    except SapUnreachable as err:
        raise UpstreamUnavailableError(
            f"{err.reason} SAP may still have saved the change: reload the list and check {endpoint_id}."
        ) from err
    if response.status_code == 404:
        raise BadRequestError(f"Endpoint {endpoint_id} was not found in SAP.")
    if response.status_code not in (200, 204):
        raise _changed(response, f"SAP did not save the change (HTTP {response.status_code}).")
    try:
        return EndpointRow(**em.read_row(response.json()))
    except ValueError:  # 204: nothing returned, so the screen reloads for the new version
        return EndpointRow(**em.read_row({"EndpointId": endpoint_id, **fields}))


async def delete_endpoint(endpoint_id: str, body: EndpointDeleteRequest, user_email: str | None = None) -> None:
    try:
        response = await _write(em.MAP_ROUTE, "DELETE", em.key_suffix(endpoint_id), None, user_email, if_match=body.version)
    except SapUnreachable as err:
        raise UpstreamUnavailableError(
            f"{err.reason} SAP may still have deleted it: reload the list and check {endpoint_id}."
        ) from err
    if response.status_code == 404:
        raise BadRequestError(f"Endpoint {endpoint_id} was not found in SAP.")
    if response.status_code not in (200, 204):
        raise _changed(response, f"SAP did not delete the endpoint (HTTP {response.status_code}).")
