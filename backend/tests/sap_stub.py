"""A SAP stand-in shared by the tests: the endpoint map (table ZFS_LMSW_T010) answers every address id with the address the app
starts from, so a test only describes the services it exercises. Install it with install(monkeypatch, handler)."""

import httpx

from app.integrations.sap import endpoint_map as em
from app.integrations.sap import endpoints as ep
from app.integrations.sap.transport import SapTransport
from app.services import lookup_service, sap_odata

ROUTES: dict[str, str] = dict(ep.DEFAULTS)
_KEY = "(EndpointId='"


def map_reply(request: httpx.Request) -> httpx.Response | None:
    """The endpoint map's answer to a read of one address, or None when the request is for something else."""
    path = request.url.path
    if request.method == "GET" and path.startswith(em.MAP_ROUTE + _KEY):
        epid = path[len(em.MAP_ROUTE) + len(_KEY):].removesuffix("')")
        route = ROUTES.get(epid)
        if route is None:
            return httpx.Response(404, json={"error": {"code": "404", "message": "No such row"}})
        return httpx.Response(200, json={"EndpointId": epid, "Route": route, "IsActive": True})
    return None


def install(monkeypatch, handler) -> SapTransport:
    def wrapped(request: httpx.Request) -> httpx.Response:
        return map_reply(request) or handler(request)

    transport = SapTransport(mode="direct", client=httpx.AsyncClient(transport=httpx.MockTransport(wrapped)))
    monkeypatch.setattr(sap_odata, "get_transport", lambda: transport)
    monkeypatch.setattr(lookup_service, "get_transport", lambda: transport)
    return transport
