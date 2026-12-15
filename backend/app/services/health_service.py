"""Business logic for the health check. Controllers call services; services never touch HTTP objects."""

import time
from datetime import datetime, timezone

_STARTED_AT = time.monotonic()


def get_health_status() -> dict:
    return {
        "service": "lms-backend",
        "status": "ok",
        "uptime_seconds": int(time.monotonic() - _STARTED_AT),
        "timestamp": datetime.now(timezone.utc),
    }
