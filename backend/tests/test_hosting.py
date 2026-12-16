from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import create_app

PRIVATE_ORIGIN = "http://192.168.1.20:5173"
PUBLIC_ORIGIN = "http://example.com"


def preflight(origin):
    client = TestClient(create_app())
    return client.options(
        "/api/health", headers={"Origin": origin, "Access-Control-Request-Method": "GET"}
    ).headers.get("access-control-allow-origin")


def test_local_host_allows_only_the_configured_client_origin(monkeypatch):
    monkeypatch.setattr(settings, "app_host", "127.0.0.1")

    assert preflight(settings.client_origin) == settings.client_origin
    assert preflight(PRIVATE_ORIGIN) is None


def test_open_network_host_allows_private_network_browsers_but_not_the_internet(monkeypatch):
    monkeypatch.setattr(settings, "app_host", "0.0.0.0")

    assert preflight(PRIVATE_ORIGIN) == PRIVATE_ORIGIN
    assert preflight("http://localhost:3000") == "http://localhost:3000"
    assert preflight(PUBLIC_ORIGIN) is None
