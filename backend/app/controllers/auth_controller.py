"""Request handlers for /auth and /users. Read the request, call the service, shape the response."""

from fastapi import Request, Response

from app.core.config import settings
from app.schemas.auth import CaptchaResponse, LoginRequest
from app.services import auth_service

COOKIE_NAME = "lmsc_session"


def _token(request: Request) -> str | None:
    return request.cookies.get(COOKIE_NAME)


def login(body: LoginRequest, response: Response) -> dict:
    # The security code is checked first, and used up whether or not it was right.
    auth_service.check_captcha(body.captcha_id, body.captcha)
    user, token = auth_service.login(body.username, body.password)
    # HttpOnly: page scripts cannot read the session. Lax: not sent on cross-site POSTs.
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=settings.session_max_hours * 3600,
        httponly=True,
        samesite="lax",
        secure=settings.is_production,
        path="/api",
    )
    return {"user": user}


def logout(request: Request, response: Response) -> dict:
    auth_service.logout(_token(request))
    response.delete_cookie(COOKIE_NAME, path="/api")
    return {"ok": True}


def me(request: Request) -> dict:
    return {"user": auth_service.require_user(_token(request))}


def users(request: Request) -> dict:
    return auth_service.list_users(auth_service.require_user(_token(request)))


def captcha() -> CaptchaResponse:
    return auth_service.new_captcha()
