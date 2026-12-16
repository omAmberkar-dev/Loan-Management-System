"""Routes for /auth: maps URLs to controllers and declares the response model."""

from fastapi import APIRouter

from app.controllers import auth_controller
from app.schemas.auth import CaptchaResponse, LoginResponse

router = APIRouter(prefix="/auth", tags=["auth"])

router.add_api_route(
    "/captcha",
    auth_controller.captcha,
    methods=["GET"],
    response_model=CaptchaResponse,
    summary="A new sign-in security code (picture and id)",
)
router.add_api_route(
    "/login",
    auth_controller.login,
    methods=["POST"],
    response_model=LoginResponse,
    summary="Sign in with user id, password and the security code",
)
