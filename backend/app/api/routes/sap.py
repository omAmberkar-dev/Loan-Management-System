"""Routes for /sap: maps URLs to controllers and declares the response model."""

from fastapi import APIRouter

from app.controllers import sap_controller
from app.schemas.sap import BridgeStatusResponse, SapConnectionResponse

router = APIRouter(prefix="/sap", tags=["sap"])

router.add_api_route(
    "/connection",
    sap_controller.connection,
    methods=["GET"],
    response_model=SapConnectionResponse,
    summary="SAP connection mode and whether SAP is reachable",
)
router.add_api_route(
    "/bridge-status",
    sap_controller.bridge_status,
    methods=["GET"],
    response_model=BridgeStatusResponse,
    summary="SAP connection mode and, in bridge mode, whether the given email's SAP Bridge is connected",
)
