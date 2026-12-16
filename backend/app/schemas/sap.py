"""Response models for /api/sap. Never carries a host, a user name or a password."""

from pydantic import BaseModel


class SapConnectionResponse(BaseModel):
    mode: str
    reachable: bool
    reason: str | None = None
