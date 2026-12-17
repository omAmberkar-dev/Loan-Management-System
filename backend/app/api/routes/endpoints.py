"""Routes for /admin/endpoints: the OData and external addresses kept in SAP (admin only)."""

from fastapi import APIRouter

from app.controllers import endpoints_controller as c
from app.schemas.endpoints import EndpointListResponse, EndpointRow

router = APIRouter(prefix="/admin/endpoints", tags=["admin"])

router.add_api_route("", c.list_endpoints, methods=["GET"], response_model=EndpointListResponse, summary="List the endpoints kept in SAP")
router.add_api_route("", c.create_endpoint, methods=["POST"], status_code=201, response_model=EndpointRow, summary="Add an endpoint")
router.add_api_route("/{endpoint_id}", c.update_endpoint, methods=["PATCH"], response_model=EndpointRow, summary="Change an endpoint's address or active flag")
router.add_api_route("/{endpoint_id}", c.delete_endpoint, methods=["DELETE"], status_code=204, summary="Delete an endpoint")
