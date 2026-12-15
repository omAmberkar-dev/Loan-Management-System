"""Request handlers for /health. Read the request, call a service, return the result."""

from app.services.health_service import get_health_status


def health() -> dict:
    return get_health_status()
