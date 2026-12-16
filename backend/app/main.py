"""FastAPI application factory and entry point.

Run locally (from the repo root):   npm run backend
Interactive API docs:               http://localhost:5055/docs
"""

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.api.routes import sap_bridge
from app.core.config import settings
from app.integrations.sap.transport import get_transport
from app.middleware.error_handlers import register_error_handlers

# This machine and the private address ranges (10.x, 172.16-31.x, 192.168.x), any port. Used only for open-network hosting.
PRIVATE_NETWORK_ORIGIN = (
    r"^https?://(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$"
)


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
        # Open-network hosting (APP_HOST=0.0.0.0): also accept browsers on this machine and private-network addresses.
        allow_origin_regex=PRIVATE_NETWORK_ORIGIN if settings.is_open_network else None,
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
