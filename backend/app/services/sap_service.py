"""SAP connection status: is SAP reachable by the configured road. Calls SAP through the transport; stores nothing."""

import base64

from app.core.config import settings
from app.integrations.sap.transport import SapUnreachable, get_transport
from app.schemas.sap import BridgeStatusResponse, SapConnectionResponse

PROBE_TIMEOUT_S = 5.0


def _basic_auth_header() -> dict[str, str]:
    token = base64.b64encode(f"{settings.sap_username}:{settings.sap_password.get_secret_value()}".encode()).decode("ascii")
    return {"Authorization": f"Basic {token}", "Accept": "application/json"}


def get_bridge_status(email: str) -> BridgeStatusResponse:
    """What the browser's SAP Bridge chip needs: the mode, and in bridge mode whether this email's machine is connected.
    Answers yes or no only, never who else is connected. Makes no SAP call."""
    transport = get_transport()
    if transport.mode != "bridge":
        return BridgeStatusResponse(mode=transport.mode)
    return BridgeStatusResponse(mode=transport.mode, connected=transport.registry.is_connected(email))


async def get_connection_status(user_email: str | None = None) -> SapConnectionResponse:
    """In bridge mode, `user_email` (the browser's X-Bridge-User) asks about that user's own machine."""
    transport = get_transport()

    if transport.mode == "bridge":
        try:
            transport.registry.route_for(user_email, pinned=transport.bridge_user)
        except SapUnreachable as err:
            return SapConnectionResponse(mode=transport.mode, reachable=False, reason=err.reason)
        return SapConnectionResponse(mode=transport.mode, reachable=True)

    if not settings.sap_base_url:
        return SapConnectionResponse(mode=transport.mode, reachable=False, reason="SAP_BASE_URL is not set.")
    if not settings.sap_username or not settings.sap_password.get_secret_value():
        return SapConnectionResponse(
            mode=transport.mode, reachable=False,
            reason="The SAP user or password is not set in the environment.",
        )

    # Any answer from SAP, even a refusal, means the road is open. Only a call that never completes is "unreachable".
    try:
        await transport.send("GET", settings.sap_base_url, headers=_basic_auth_header(), timeout=PROBE_TIMEOUT_S)
    except SapUnreachable as err:
        return SapConnectionResponse(mode=transport.mode, reachable=False, reason=err.reason)
    return SapConnectionResponse(mode=transport.mode, reachable=True)
