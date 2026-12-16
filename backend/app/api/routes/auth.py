"""Routes for /auth (sign-in, sign-out, current user) and /users (admin list)."""

from fastapi import APIRouter

from app.controllers import auth_controller
from app.schemas.auth import CaptchaResponse, OkResponse, SessionResponse, UsersResponse

router = APIRouter(tags=["auth"])

router.add_api_route("/auth/captcha", auth_controller.captcha, methods=["GET"], response_model=CaptchaResponse, summary="A new sign-in security code (picture and id)")
router.add_api_route("/auth/login", auth_controller.login, methods=["POST"], response_model=SessionResponse, summary="Sign in with user id, password and the security code")
router.add_api_route("/auth/logout", auth_controller.logout, methods=["POST"], response_model=OkResponse, summary="Sign out")
router.add_api_route("/auth/me", auth_controller.me, methods=["GET"], response_model=SessionResponse, summary="Current user")
router.add_api_route("/users", auth_controller.users, methods=["GET"], response_model=UsersResponse, summary="Users and roles (admin)")
