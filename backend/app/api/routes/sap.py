"""Routes for /sap: maps URLs to controllers and declares the response model."""

from fastapi import APIRouter

from app.controllers import sap_controller
from app.schemas.sap import SapConnectionResponse

router = APIRouter(prefix="/sap", tags=["sap"])

router.add_api_route(
    "/connection",
    sap_controller.connection,
    methods=["GET"],
    response_model=SapConnectionResponse,
    summary="SAP connection mode and whether SAP is reachable",
)
