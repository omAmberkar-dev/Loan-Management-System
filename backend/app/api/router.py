"""Collects every feature router under the /api prefix.

To add a feature: create app/api/routes/<feature>.py with a `router`, then include it here.
"""

from fastapi import APIRouter

from app.api.routes import auth, customers, health, lookups, sap, verification

api_router = APIRouter(prefix="/api")

api_router.include_router(health.router)
api_router.include_router(sap.router)
api_router.include_router(auth.router)
api_router.include_router(verification.router)
api_router.include_router(customers.router)
api_router.include_router(lookups.router)
