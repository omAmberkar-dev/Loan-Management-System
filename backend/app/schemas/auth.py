"""Request and response models for /auth. Never carries a password back."""

from pydantic import BaseModel, Field


class CaptchaResponse(BaseModel):
    captcha_id: str
    image: str  # a PNG as a data URL
    expires_in: int  # seconds the code can be used for


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)
    captcha_id: str = Field(min_length=1, max_length=100)
    captcha: str = Field(min_length=1, max_length=10)


class AuthUser(BaseModel):
    username: str
    name: str
    roles: list[str]


class LoginResponse(BaseModel):
    user: AuthUser
