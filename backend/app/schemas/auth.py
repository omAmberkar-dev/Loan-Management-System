"""Pydantic models for /auth and /users."""

from pydantic import BaseModel, Field


class CaptchaResponse(BaseModel):
    captcha_id: str
    image: str  # a PNG as a data URL
    expires_in: int  # seconds the code can be used for


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)
    captcha_id: str = Field(min_length=1, max_length=100)
    captcha: str = Field(min_length=1, max_length=10)


class UserOut(BaseModel):
    username: str
    name: str
    role: str
    roleLabel: str
    grants: list[str]
    validFrom: str | None = None
    validTo: str | None = None


class SessionResponse(BaseModel):
    user: UserOut


class RoleOut(BaseModel):
    role: str
    label: str
    grants: list[str]


class UsersResponse(BaseModel):
    users: list[UserOut]
    roles: list[RoleOut]


class OkResponse(BaseModel):
    ok: bool = True
