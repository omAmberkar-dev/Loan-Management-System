"""Request handlers for /admin/endpoints. Check the session and the admin grant, call the service."""

from fastapi import Header, Request

from app.controllers.auth_controller import _token
from app.schemas.endpoints import (
    EndpointCreateRequest,
    EndpointDeleteRequest,
    EndpointListResponse,
    EndpointRow,
    EndpointUpdateRequest,
)
from app.services import auth_service, endpoint_service
from app.utils.errors import ForbiddenError


def _admin(request: Request) -> None:
    user = auth_service.require_user(_token(request))
    if not auth_service.has_grant(user["grants"], "users", "manage"):
        raise ForbiddenError("You do not have access to the endpoint settings.")


async def list_endpoints(request: Request, x_bridge_user: str | None = Header(default=None)) -> EndpointListResponse:
    _admin(request)
    rows = await endpoint_service.list_endpoints(x_bridge_user)
    return EndpointListResponse(endpoints=rows, missing=endpoint_service.missing_endpoints(rows))


async def create_endpoint(body: EndpointCreateRequest, request: Request, x_bridge_user: str | None = Header(default=None)) -> EndpointRow:
    _admin(request)
    return await endpoint_service.create_endpoint(body, x_bridge_user)


async def update_endpoint(
    endpoint_id: str, body: EndpointUpdateRequest, request: Request, x_bridge_user: str | None = Header(default=None)
) -> EndpointRow:
    _admin(request)
    return await endpoint_service.update_endpoint(endpoint_id, body, x_bridge_user)


async def delete_endpoint(
    endpoint_id: str, body: EndpointDeleteRequest, request: Request, x_bridge_user: str | None = Header(default=None)
) -> None:
    _admin(request)
    await endpoint_service.delete_endpoint(endpoint_id, body, x_bridge_user)
