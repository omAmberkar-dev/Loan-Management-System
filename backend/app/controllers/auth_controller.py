"""Request handlers for /auth. Read the request, call a service, return the result."""

from app.schemas.auth import CaptchaResponse, LoginRequest, LoginResponse
from app.services import auth_service


def captcha() -> CaptchaResponse:
    return auth_service.new_captcha()


def login(payload: LoginRequest) -> LoginResponse:
    user = auth_service.authenticate(payload.username, payload.password, payload.captcha_id, payload.captcha)
    return LoginResponse(user=user)
