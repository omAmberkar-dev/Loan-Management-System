"""Request handlers for /lookups. Check the session, call the service."""

from fastapi import Header, Query, Request

from app.controllers.auth_controller import _token
from app.schemas.lookups import LookupResponse
from app.services import auth_service, lookup_service


async def get_lookup(
    name: str, request: Request, q: str = Query(default="", max_length=60), x_bridge_user: str | None = Header(default=None)
) -> LookupResponse:
    auth_service.require_user(_token(request))
    return await lookup_service.get_lookup(name, x_bridge_user, q)
