"""Request handlers for /drawdowns. Check the session, call the service."""

from fastapi import Header, Path, Query, Request

from app.controllers.auth_controller import _token
from app.schemas.drawdowns import (
    DrawdownApproveRequest,
    DrawdownApproveResponse,
    DrawdownCreateRequest,
    DrawdownCreateResponse,
    DrawdownForm,
    DrawdownListResponse,
    DrawdownRow,
)
from app.schemas.sanctions import PushBackRequest
from app.services import auth_service, drawdown_service, sanction_service


async def list_drawdowns(
    request: Request, status: str = "",
    sanction_from: str = Query(default="", alias="sanctionFrom", max_length=13),
    sanction_to: str = Query(default="", alias="sanctionTo", max_length=13),
    drawdown_from: str = Query(default="", alias="drawdownFrom", max_length=13),
    drawdown_to: str = Query(default="", alias="drawdownTo", max_length=13),
    x_bridge_user: str | None = Header(default=None),
) -> DrawdownListResponse:
    auth_service.require_user(_token(request))
    filters = {
        "status": status, "sanctionFrom": sanction_from, "sanctionTo": sanction_to,
        "drawdownFrom": drawdown_from, "drawdownTo": drawdown_to,
    }
    return DrawdownListResponse(drawdowns=await sanction_service.list_drawdowns(filters, x_bridge_user))


async def create_drawdown(
    body: DrawdownCreateRequest, request: Request, x_bridge_user: str | None = Header(default=None)
) -> DrawdownCreateResponse:
    user = auth_service.require_user(_token(request))
    return await drawdown_service.create_drawdown(body, x_bridge_user, maker=user["username"])


DrawdownIdPath = Path(min_length=1, max_length=13, pattern=r"^[A-Za-z0-9]+$")


async def get_drawdown(
    request: Request, drawdown_id: str = DrawdownIdPath, x_bridge_user: str | None = Header(default=None)
) -> DrawdownForm:
    auth_service.require_user(_token(request))
    return await drawdown_service.get_drawdown(drawdown_id, x_bridge_user)


async def update_drawdown(
    body: DrawdownCreateRequest, request: Request, drawdown_id: str = DrawdownIdPath,
    x_bridge_user: str | None = Header(default=None),
) -> DrawdownRow:
    user = auth_service.require_user(_token(request))
    return await drawdown_service.update_drawdown(drawdown_id, body, x_bridge_user, maker=user["username"])


async def push_back_drawdown(
    body: PushBackRequest, request: Request, drawdown_id: str = DrawdownIdPath,
    x_bridge_user: str | None = Header(default=None),
) -> DrawdownRow:
    user = auth_service.require_user(_token(request))
    return await drawdown_service.push_back_drawdown(drawdown_id, body.remarks, x_bridge_user, checker=user["username"])


async def approve_drawdowns(
    body: DrawdownApproveRequest, request: Request, x_bridge_user: str | None = Header(default=None)
) -> DrawdownApproveResponse:
    user = auth_service.require_user(_token(request))
    results = await drawdown_service.approve_drawdowns(body.drawdowns, x_bridge_user, checker=user["username"])
    return DrawdownApproveResponse(results=results)
