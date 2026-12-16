"""Pydantic models for /auth and /users."""

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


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
