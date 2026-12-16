"""Request handlers for /verification. Only a signed-in user who can create or edit a customer may verify."""

from fastapi import Request

from app.controllers.auth_controller import _token
from app.schemas.verification import VerifyRequest
from app.services import auth_service, verification_service
from app.utils.errors import ForbiddenError


def _require_editor(request: Request) -> None:
    user = auth_service.require_user(_token(request))
    grants = user["grants"]
    if not (auth_service.has_grant(grants, "customer", "create") or auth_service.has_grant(grants, "customer", "edit")):
        raise ForbiddenError("You do not have access to verify identity details.")


def available(request: Request) -> dict:
    _require_editor(request)
    return {"services": verification_service.services()}


def verify(body: VerifyRequest, request: Request) -> dict:
    _require_editor(request)
    return verification_service.verify(body.type, body.value, body.context)
