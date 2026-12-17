"""Request handlers for /sanctions. Check the session, call the service."""

from fastapi import Header, Path, Query, Request

from app.controllers.auth_controller import _token
from app.schemas.sanctions import (
    SanctionApproveRequest,
    SanctionApproveResponse,
    SanctionCreateRequest,
    SanctionCreateResponse,
    SanctionForm,
    SanctionListResponse,
    SanctionRow,
    PushBackRequest,
)
from app.services import auth_service, sanction_service


async def create_sanction(
    body: SanctionCreateRequest, request: Request, x_bridge_user: str | None = Header(default=None)
) -> SanctionCreateResponse:
    user = auth_service.require_user(_token(request))
    return await sanction_service.create_sanction(body, x_bridge_user, maker=user["username"])


SanctionIdPath = Path(min_length=1, max_length=13, pattern=r"^[A-Za-z0-9]+$")


async def get_sanction(
    request: Request, sanction_id: str = SanctionIdPath, x_bridge_user: str | None = Header(default=None)
) -> SanctionForm:
    auth_service.require_user(_token(request))
    return await sanction_service.get_sanction(sanction_id, x_bridge_user)


async def update_sanction(
    body: SanctionCreateRequest, request: Request, sanction_id: str = SanctionIdPath,
    x_bridge_user: str | None = Header(default=None),
) -> SanctionRow:
    user = auth_service.require_user(_token(request))
    return await sanction_service.update_sanction(sanction_id, body, x_bridge_user, maker=user["username"])


async def push_back_sanction(
    body: PushBackRequest, request: Request, sanction_id: str = SanctionIdPath,
    x_bridge_user: str | None = Header(default=None),
) -> SanctionRow:
    user = auth_service.require_user(_token(request))
    return await sanction_service.push_back_sanction(sanction_id, body.remarks, x_bridge_user, checker=user["username"])


async def approve_sanctions(
    body: SanctionApproveRequest, request: Request, x_bridge_user: str | None = Header(default=None)
) -> SanctionApproveResponse:
    user = auth_service.require_user(_token(request))
    results = await sanction_service.approve_sanctions(body.sanctions, x_bridge_user, checker=user["username"])
    return SanctionApproveResponse(results=results)


async def list_sanctions(
    request: Request, status: str = "", customer_from: str = Query(default="", alias="customerFrom", max_length=10),
    customer_to: str = Query(default="", alias="customerTo", max_length=10),
    sanction_from: str = Query(default="", alias="sanctionFrom", max_length=13),
    sanction_to: str = Query(default="", alias="sanctionTo", max_length=13),
    x_bridge_user: str | None = Header(default=None),
) -> SanctionListResponse:
    auth_service.require_user(_token(request))
    filters = {
        "status": status, "customerFrom": customer_from, "customerTo": customer_to,
        "sanctionFrom": sanction_from, "sanctionTo": sanction_to,
    }
    return SanctionListResponse(sanctions=await sanction_service.list_sanctions(filters, x_bridge_user))
