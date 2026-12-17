"""Response models for /api/lookups: a code and its text, for a drop-down."""

from pydantic import BaseModel


class LookupItem(BaseModel):
    code: str
    desc: str


class LookupResponse(BaseModel):
    items: list[LookupItem]
