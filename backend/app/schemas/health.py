"""Response models for the health endpoint. These appear in the generated OpenAPI docs."""

from datetime import datetime

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    service: str = Field(examples=["lms-backend"])
    status: str = Field(examples=["ok"])
    uptime_seconds: int = Field(examples=[42])
    timestamp: datetime
