"""Request handlers for /auth. Read the request, call a service, return the result."""

from app.schemas.auth import LoginRequest, LoginResponse
from app.services import auth_service


def login(payload: LoginRequest) -> LoginResponse:
    user = auth_service.authenticate(payload.username, payload.password)
    return LoginResponse(user=user)
