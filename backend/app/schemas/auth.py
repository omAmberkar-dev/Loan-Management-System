"""Request and response models for /auth. Never carries a password back."""

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)


class AuthUser(BaseModel):
    username: str
    name: str
    roles: list[str]


class LoginResponse(BaseModel):
    user: AuthUser
