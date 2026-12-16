"""Request handlers for /api/sap. Calls the service only, never SAP directly."""

from fastapi import Header

from app.schemas.sap import BridgeStatusResponse, SapConnectionResponse
from app.services import sap_service


async def connection(x_bridge_user: str | None = Header(default=None)) -> SapConnectionResponse:
    return await sap_service.get_connection_status(x_bridge_user)


def bridge_status(email: str = "", x_bridge_user: str | None = Header(default=None)) -> BridgeStatusResponse:
    return sap_service.get_bridge_status(email or x_bridge_user or "")
