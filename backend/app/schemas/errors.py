"""Error body returned for every failed request: { "message": ..., "details": ... }."""

from typing import Any

from pydantic import BaseModel


class ErrorResponse(BaseModel):
    message: str
    details: Any | None = None
