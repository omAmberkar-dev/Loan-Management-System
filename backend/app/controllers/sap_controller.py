"""Request handlers for /api/sap. Calls the service only, never SAP directly."""

from app.schemas.sap import SapConnectionResponse
from app.services import sap_service


async def connection() -> SapConnectionResponse:
    return await sap_service.get_connection_status()
