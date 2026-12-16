"""FastAPI application factory and entry point.

Run locally (from the repo root):   npm run backend
Interactive API docs:               http://localhost:5000/docs
"""

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.api.routes import sap_bridge
from app.core.config import settings
from app.integrations.sap.transport import get_transport
from app.middleware.error_handlers import register_error_handlers


def create_app() -> FastAPI:
    logging.basicConfig(level=settings.log_level.upper())
    # Fails here, at start-up, on a bad SAP_CONNECTION_MODE or SAP_RELAY_URL.
    sap_transport = get_transport()

    app = FastAPI(
        title="LMS Backend",
        version="0.1.0",
        description="Backend for the Loan Management System. Business data lives in SAP.",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.client_origin],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_error_handlers(app)
    app.include_router(api_router)
    if sap_transport.mode == "bridge":
        app.include_router(sap_bridge.router)

    return app


app = create_app()
