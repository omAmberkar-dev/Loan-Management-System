"""Routes for /health: maps URLs to controllers and declares the response model."""

from fastapi import APIRouter

from app.controllers import health_controller
from app.schemas.health import HealthResponse

router = APIRouter(prefix="/health", tags=["health"])

router.add_api_route(
    "",
    health_controller.health,
    methods=["GET"],
    response_model=HealthResponse,
    summary="Liveness check",
)
