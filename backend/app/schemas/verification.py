"""Models for /verification."""

from pydantic import BaseModel, Field


class VerifyRequest(BaseModel):
    type: str = Field(min_length=1, max_length=16)
    value: str = Field(min_length=1, max_length=64)
    # The form's other values a UDYAM or BANK check compares with the record: { pan, ifsc, accountHolderName }.
    context: dict[str, str] | None = None


class ServicesResponse(BaseModel):
    services: list[str]
