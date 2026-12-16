import asyncio
import base64
import json

import httpx
import pytest
from starlette.websockets import WebSocketDisconnect

from app.integrations.sap.transport import (
    BridgeRegistry,
    ConnectionModeError,
    RELAY_UPSTREAM_REASON,
    SapTransport,
    SapUnreachable,
    normalize_mode,
    normalize_relay_url,
)

SAP_URL = "https://sap-host.example:44300/sap/opu/odata4/sap/zapi/srvd_a2x/sap/zsvc/0001/Loans"


def client_with(handler):
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


async def settle():
    """Lets a freshly started serve() task run until it has said hello and registered."""
    for _ in range(100):
        await asyncio.sleep(0)


# ---- settings -----------------------------------------------------------------------------------------------------------------

def test_mode_defaults_to_direct_and_is_case_insensitive():
    assert normalize_mode("") == "direct"
    assert normalize_mode(None) == "direct"
    assert normalize_mode(" Relay ") == "relay"
    assert normalize_mode("BRIDGE") == "bridge"


def test_unknown_mode_is_refused_with_the_setting_name():
    with pytest.raises(ConnectionModeError, match="SAP_CONNECTION_MODE"):
        normalize_mode("tunnel")


def test_relay_url_must_be_an_origin():
    assert normalize_relay_url("") == "http://localhost:3001"
    assert normalize_relay_url("http://10.0.0.5:3001/") == "http://10.0.0.5:3001"
    with pytest.raises(ConnectionModeError):
        normalize_relay_url("http://localhost:3001/sap")
    with pytest.raises(ConnectionModeError):
        normalize_relay_url("ftp://localhost:3001")


# ---- direct and relay ---------------------------------------------------------------------------------------------------------

def test_direct_sends_to_sap_unchanged():
    seen = {}

    def handler(request):
        seen["url"] = str(request.url)
        seen["auth"] = request.headers.get("authorization")
        return httpx.Response(200, json={"value": []})

    transport = SapTransport(mode="direct", client=client_with(handler))
    res = asyncio.run(transport.send("GET", SAP_URL, headers={"Authorization": "Basic x"}, timeout=5))

    assert seen["url"] == SAP_URL
    assert seen["auth"] == "Basic x"
    assert res.status_code == 200
    assert res.json() == {"value": []}


def test_relay_keeps_path_and_query_and_swaps_the_origin():
    seen = {}

    def handler(request):
        seen["url"] = str(request.url)
        return httpx.Response(200, json={})

    transport = SapTransport(mode="relay", relay_url="http://localhost:3001", client=client_with(handler))
    asyncio.run(transport.send("GET", SAP_URL + "?$top=5", timeout=5))

    assert seen["url"] == "http://localhost:3001" + SAP_URL.split("sap-host.example:44300", 1)[1] + "?$top=5"


def test_relay_html_502_means_vpn_is_down():
    transport = SapTransport(mode="relay", client=client_with(lambda r: httpx.Response(502, text="<html>bad gateway</html>")))
    with pytest.raises(SapUnreachable) as err:
        asyncio.run(transport.send("GET", SAP_URL, timeout=5))
    assert err.value.reason == RELAY_UPSTREAM_REASON


def test_relay_not_running_gives_a_relay_reason_without_the_host():
    def handler(request):
        raise httpx.ConnectError("connection refused to sap-host.example")

    transport = SapTransport(mode="relay", client=client_with(handler))
    with pytest.raises(SapUnreachable) as err:
        asyncio.run(transport.send("GET", SAP_URL, timeout=5))
    assert "sap-relay.exe" in err.value.reason
    assert "sap-host.example" not in err.value.reason


def test_direct_timeout_is_reported_not_raised_raw():
    def handler(request):
        raise httpx.ReadTimeout("slow")

    transport = SapTransport(mode="direct", client=client_with(handler))
    with pytest.raises(SapUnreachable, match="did not answer in time"):
        asyncio.run(transport.send("GET", SAP_URL, timeout=1))


# ---- bridge -------------------------------------------------------------------------------------------------------------------

class FakeMachine:
    """Stands in for a WebSocket from the SAP Bridge app. It says hello, then answers each request frame."""

    def __init__(self, email, *, answer=None):
        self.email = email
        self.answer = answer or (lambda frame: {"type": "response", "id": frame["id"], "status": 200,
                                                "headers": {"Content-Type": "application/json"},
                                                "bodyB64": base64.b64encode(b'{"ok": true}').decode()})
        self.sent = []
        self.inbox = None
        self.closed = False

    async def accept(self):
        self.inbox = asyncio.Queue()
        await self.inbox.put(json.dumps({"type": "hello", "email": self.email, "client": "test", "sapReachable": True}))

    async def receive_text(self):
        item = await self.inbox.get()
        if item is None:
            raise WebSocketDisconnect(1000)
        return item

    async def send_text(self, text):
        frame = json.loads(text)
        self.sent.append(frame)
        if frame.get("type") == "request":
            await self.inbox.put(json.dumps(self.answer(frame)))

    async def close(self, code=1000, reason=""):
        self.closed = True
        await self.inbox.put(None)


def test_bridge_carries_a_user_call_to_the_named_machine():
    async def scenario():
        registry = BridgeRegistry(ping_interval=3600, hello_timeout=5, timeout_grace=1)
        machine = FakeMachine("Adil@Example.com")
        serving = asyncio.create_task(registry.serve(machine))
        await settle()

        transport = SapTransport(mode="bridge", registry=registry)
        res = await transport.send("GET", SAP_URL, headers={"Authorization": "Basic x"}, timeout=5,
                                   user_email="adil@example.com")

        request_frame = next(f for f in machine.sent if f["type"] == "request")
        assert request_frame["url"] == SAP_URL
        assert request_frame["method"] == "GET"
        assert res.status_code == 200
        assert res.json() == {"ok": True}

        await machine.close()
        await serving
        assert registry.connected_emails() == []

    asyncio.run(scenario())


def test_bridge_refuses_a_user_whose_machine_is_not_connected():
    registry = BridgeRegistry()
    with pytest.raises(SapUnreachable, match="Connect your machine"):
        registry.route_for("nobody@example.com")


def test_bridge_background_calls_use_longest_connected_when_nothing_is_pinned():
    async def scenario():
        registry = BridgeRegistry(ping_interval=3600, hello_timeout=5)
        first, second = FakeMachine("first@example.com"), FakeMachine("second@example.com")
        t1 = asyncio.create_task(registry.serve(first))
        await settle()
        t2 = asyncio.create_task(registry.serve(second))
        await settle()

        assert registry.route_for(None) == "first@example.com"
        assert registry.route_for(None, pinned="second@example.com") == "second@example.com"

        await first.close()
        await second.close()
        await t1
        await t2

    asyncio.run(scenario())


def test_bridge_error_frame_becomes_unreachable_with_the_machines_words():
    async def scenario():
        registry = BridgeRegistry(ping_interval=3600, hello_timeout=5, timeout_grace=1)
        machine = FakeMachine(
            "adil@example.com",
            answer=lambda f: {"type": "error", "id": f["id"], "code": "host_not_allowed", "message": "Host is not on the allowed list."},
        )
        serving = asyncio.create_task(registry.serve(machine))
        await settle()
        transport = SapTransport(mode="bridge", registry=registry)
        with pytest.raises(SapUnreachable, match="allowed list"):
            await transport.send("GET", SAP_URL, timeout=5, user_email="adil@example.com")
        await machine.close()
        await serving

    asyncio.run(scenario())
