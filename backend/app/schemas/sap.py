"""Response models for /api/sap. Never carries a host, a user name or a password."""

from pydantic import BaseModel


class BridgeStatusResponse(BaseModel):
    mode: str
    # Only meaningful in bridge mode: is the machine for this email connected? None in direct and relay mode.
    connected: bool | None = None


class SapConnectionResponse(BaseModel):
    mode: str
    reachable: bool
    reason: str | None = None
