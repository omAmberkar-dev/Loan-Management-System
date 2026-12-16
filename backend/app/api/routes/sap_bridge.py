"""The SAP Bridge desktop app's WebSocket. Mounted only when SAP_CONNECTION_MODE=bridge (see app/main.py)."""

from fastapi import APIRouter, WebSocket

from app.integrations.sap.transport import BRIDGE_PATH, bridge_registry

router = APIRouter(tags=["sap"])


@router.websocket(BRIDGE_PATH)
async def connect(ws: WebSocket) -> None:
    await bridge_registry.serve(ws)
