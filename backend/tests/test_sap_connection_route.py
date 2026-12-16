import httpx
from fastapi.testclient import TestClient

from app.core.config import settings
from app.integrations.sap.transport import BridgeRegistry, SapTransport
from app.main import create_app
from app.services import sap_service


def configure(monkeypatch, transport, **values):
    defaults = {"sap_base_url": "https://sap-host.example:44300", "sap_username": "FS_TEST", "sap_password": ""}
    for name, value in {**defaults, **values}.items():
        if name == "sap_password":
            from pydantic import SecretStr
            value = SecretStr(value)
        monkeypatch.setattr(settings, name, value)
    monkeypatch.setattr(sap_service, "get_transport", lambda: transport)


def test_connection_route_is_public_json_and_names_no_host(monkeypatch):
    transport = SapTransport(mode="direct", client=httpx.AsyncClient(transport=httpx.MockTransport(
        lambda r: httpx.Response(401))))
    configure(monkeypatch, transport, sap_password="not-a-real-secret")

    response = TestClient(create_app()).get("/api/sap/connection")

    assert response.status_code == 200
    body = response.json()
    assert body == {"mode": "direct", "reachable": True, "reason": None}
    assert "sap-host" not in response.text


def test_direct_without_a_password_is_not_reachable(monkeypatch):
    transport = SapTransport(mode="direct", client=httpx.AsyncClient(transport=httpx.MockTransport(
        lambda r: httpx.Response(200))))
    configure(monkeypatch, transport, sap_password="")

    body = TestClient(create_app()).get("/api/sap/connection").json()

    assert body["reachable"] is False
    assert "password" in body["reason"]


def test_direct_with_no_answer_reports_unreachable_without_the_host(monkeypatch):
    def handler(request):
        raise httpx.ConnectError("sap-host.example refused")

    transport = SapTransport(mode="direct", client=httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    configure(monkeypatch, transport, sap_password="not-a-real-secret")

    body = TestClient(create_app()).get("/api/sap/connection").json()

    assert body["reachable"] is False
    assert body["reason"]
    assert "sap-host" not in body["reason"]


def test_bridge_with_nobody_connected_is_not_reachable(monkeypatch):
    transport = SapTransport(mode="bridge", registry=BridgeRegistry())
    configure(monkeypatch, transport)

    body = TestClient(create_app()).get("/api/sap/connection").json()

    assert body["mode"] == "bridge"
    assert body["reachable"] is False
    assert "Nobody is connected" in body["reason"]


def test_bridge_status_in_direct_mode_says_the_mode_and_nothing_else(monkeypatch):
    transport = SapTransport(mode="direct", client=httpx.AsyncClient(transport=httpx.MockTransport(
        lambda r: httpx.Response(200))))
    configure(monkeypatch, transport)

    body = TestClient(create_app()).get("/api/sap/bridge-status", params={"email": "a@example.com"}).json()

    assert body == {"mode": "direct", "connected": None}


def test_bridge_status_says_whether_this_email_is_connected(monkeypatch):
    registry = BridgeRegistry()
    transport = SapTransport(mode="bridge", registry=registry)
    configure(monkeypatch, transport)
    client = TestClient(create_app())

    assert client.get("/api/sap/bridge-status", params={"email": "a@example.com"}).json() == {
        "mode": "bridge", "connected": False}
    assert client.get("/api/sap/bridge-status").json()["connected"] is False


def test_bridge_connection_check_asks_about_the_users_own_machine(monkeypatch):
    transport = SapTransport(mode="bridge", registry=BridgeRegistry())
    configure(monkeypatch, transport)

    body = TestClient(create_app()).get("/api/sap/connection", headers={"X-Bridge-User": "me@example.com"}).json()

    assert body["reachable"] is False
    assert "Connect your machine in SAP Bridge" in body["reason"]
