"""How the LMS backend reaches SAP: one setting, three roads.

    SAP_CONNECTION_MODE=direct   backend --https--> SAP                                        (backend inside SAP's network or on the VPN)
    SAP_CONNECTION_MODE=relay    backend --http--> sap-relay.exe (same machine) --VPN--> SAP    (SAP_RELAY_URL, default http://localhost:3001)
    SAP_CONNECTION_MODE=bridge   backend <--WebSocket, opened by the SAP Bridge app on a VPN laptop--> SAP

The browser never talks to SAP, the relay or the bridge, and never holds an SAP credential. Services call `SapTransport.send()`
and do not care which road is used. Nothing here stores business data. The bridge registry holds connection state only, so
bridge mode needs ONE worker process.

Ported from the Customer-Onboarding repo (portal/integrations/sap_transport.py, sap_bridge.py), protocol v1, to asyncio / FastAPI.
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import re
import time
import uuid
from dataclasses import dataclass, field
from functools import lru_cache
from typing import Any
from urllib.parse import urlsplit

import httpx
from starlette.websockets import WebSocket, WebSocketDisconnect

log = logging.getLogger(__name__)

MODES = ("direct", "relay", "bridge")
DEFAULT_RELAY_URL = "http://localhost:3001"
PROTOCOL_VERSION = 1
BRIDGE_PATH = "/bridge/connect"
PING_INTERVAL_S = 20
HELLO_TIMEOUT_S = 15
TIMEOUT_GRACE_S = 5
REPLACED_CLOSE_CODE = 4000
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

RELAY_UPSTREAM_REASON = (
    "The SAP local relay is running but could not reach SAP. Connect the VPN and try again "
    "(if it is connected, SAP itself may be down)."
)


class ConnectionModeError(ValueError):
    """A bad SAP_CONNECTION_MODE or SAP_RELAY_URL. Raised at start-up, never on a SAP call."""


class SapUnreachable(Exception):
    """The request never completed. `reason` is user-facing and never names the SAP host."""

    def __init__(self, reason: str):
        super().__init__(reason)
        self.reason = reason


@dataclass
class SapResponse:
    status_code: int
    headers: dict[str, str]
    content: bytes

    @property
    def text(self) -> str:
        return self.content.decode("utf-8", errors="replace")

    def json(self) -> Any:
        return json.loads(self.text)


def normalize_mode(raw: str | None) -> str:
    mode = (raw or "").strip().lower() or "direct"
    if mode not in MODES:
        raise ConnectionModeError(
            f'SAP_CONNECTION_MODE="{raw}" is not a connection mode. Use one of: {" | ".join(MODES)}.'
        )
    return mode


def normalize_relay_url(raw: str | None) -> str:
    url = (raw or "").strip().rstrip("/")
    if not url:
        return DEFAULT_RELAY_URL
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.netloc or parts.path:
        raise ConnectionModeError(f'SAP_RELAY_URL must be an http(s) origin such as {DEFAULT_RELAY_URL} (got "{url}").')
    return url


def normalize_email(email: Any) -> str:
    return email.strip().lower() if isinstance(email, str) else ""


def _is_json(raw: bytes) -> bool:
    try:
        json.loads(raw)
        return True
    except ValueError:
        return False


# ---- direct and relay: plain HTTP ----------------------------------------------------------------------------------------------

class HttpTransport:
    """Direct and relay roads. Relay keeps the path and query and swaps the origin for SAP_RELAY_URL."""

    def __init__(self, mode: str, *, relay_url: str | None = None, verify: bool = True, client: httpx.AsyncClient | None = None):
        self.mode = mode
        self.relay_url = relay_url
        self._client = client or httpx.AsyncClient(verify=verify)

    async def send(self, method: str, url: str, *, headers: dict | None, content: bytes | None, timeout: float) -> SapResponse:
        target = url
        if self.mode == "relay":
            parts = urlsplit(url)
            target = self.relay_url + parts.path + (f"?{parts.query}" if parts.query else "")
        try:
            res = await self._client.request(method, target, headers=headers, content=content, timeout=timeout)
        except httpx.TimeoutException:
            raise SapUnreachable(self._timeout_reason()) from None
        except httpx.HTTPError as err:
            raise SapUnreachable(self._unreachable_reason(err)) from None
        # The relay's own failure to reach SAP is a 502/504 that is not an OData answer: the VPN is down.
        if self.mode == "relay" and res.status_code in (502, 504) and not _is_json(res.content):
            raise SapUnreachable(RELAY_UPSTREAM_REASON)
        return SapResponse(res.status_code, {k.lower(): v for k, v in res.headers.items()}, res.content)

    def _timeout_reason(self) -> str:
        if self.mode == "relay":
            return f"The SAP local relay ({self.relay_url}) did not answer in time. Check that the relay and the VPN are up."
        return "SAP did not answer in time. Check the network or VPN to SAP, then try again."

    def _unreachable_reason(self, err: httpx.HTTPError) -> str:
        # Never include str(err): it can name the SAP host.
        if self.mode == "relay":
            if isinstance(err, httpx.ConnectError):
                return f"Nothing answers at SAP_RELAY_URL ({self.relay_url}). Start sap-relay.exe, then try again."
            return f"The SAP local relay ({self.relay_url}) could not be reached. Check SAP_RELAY_URL and that the relay is running."
        return "SAP could not be reached from this server. Check the network or VPN to SAP, then try again."


# ---- bridge: calls carried over a WebSocket that the SAP Bridge app opened ----------------------------------------------------

@dataclass
class _Link:
    email: str
    ws: WebSocket
    since: float = field(default_factory=time.monotonic)
    pending: dict[str, asyncio.Future] = field(default_factory=dict)
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)

    def fail_all(self, error: Exception) -> None:
        calls, self.pending = list(self.pending.values()), {}
        for fut in calls:
            if not fut.done():
                fut.set_exception(error)


class BridgeRegistry:
    """Which SAP Bridge machines are connected, and one request sent down one of them."""

    def __init__(self, *, ping_interval: float = PING_INTERVAL_S, hello_timeout: float = HELLO_TIMEOUT_S,
                 timeout_grace: float = TIMEOUT_GRACE_S):
        self._links: dict[str, _Link] = {}
        self.ping_interval = ping_interval
        self.hello_timeout = hello_timeout
        self.timeout_grace = timeout_grace

    def is_connected(self, email: Any) -> bool:
        return normalize_email(email) in self._links

    def connected_emails(self) -> list[str]:
        return sorted(self._links)

    def route_for(self, user_email: str | None = None, *, pinned: str | None = None) -> str:
        """The machine that makes the next call.
        A user's call goes to the machine that user named. A call with no user (schedulers, the portal) goes to the pinned
        machine if one is set, else to the machine connected longest, so one job does not hop machines mid-run."""
        if normalize_email(user_email):
            email = normalize_email(user_email)
            if email not in self._links:
                raise SapUnreachable("Connect your machine in SAP Bridge, then try again.")
            return email
        pinned_email = normalize_email(pinned)
        if pinned_email:
            if pinned_email not in self._links:
                raise SapUnreachable("The SAP Bridge machine set for background work is not connected.")
            return pinned_email
        if not self._links:
            raise SapUnreachable("Nobody is connected in SAP Bridge, so SAP cannot be reached right now.")
        return min(self._links.values(), key=lambda link: link.since).email

    async def serve(self, ws: WebSocket) -> None:
        """Runs for as long as one desktop app stays connected."""
        await ws.accept()
        link: _Link | None = None
        pinger: asyncio.Task | None = None
        try:
            hello = _parse_hello(await asyncio.wait_for(ws.receive_text(), self.hello_timeout))
            if hello is None:
                await _reject(ws, "bad_hello", "Expected a hello frame with a valid email.")
                return
            link = _Link(hello["email"], ws)
            previous = self._links.get(link.email)
            self._links[link.email] = link
            if previous is not None:
                previous.fail_all(SapUnreachable("Replaced by a newer connection."))
                try:
                    await previous.ws.close(REPLACED_CLOSE_CODE, "replaced")
                except Exception:  # noqa: BLE001 - it may be gone already
                    pass
            await self._send(link, {"type": "welcome", "v": PROTOCOL_VERSION, "email": link.email})
            log.info("SAP_BRIDGE_CONNECTED a machine joined (%d connected)", len(self._links))
            pinger = asyncio.create_task(self._ping(link))
            while True:
                self._dispatch(link, await ws.receive_text())
        except (WebSocketDisconnect, asyncio.TimeoutError):
            pass
        except Exception:  # noqa: BLE001 - one socket's failure must not reach the server
            log.exception("SAP_BRIDGE_SOCKET_FAILED")
        finally:
            if pinger is not None:
                pinger.cancel()
            if link is not None:
                if self._links.get(link.email) is link:
                    del self._links[link.email]
                link.fail_all(SapUnreachable("The SAP Bridge connection closed."))
                log.info("SAP_BRIDGE_DISCONNECTED a machine left (%d connected)", len(self._links))

    async def request(self, email: str, method: str, url: str, *, headers: dict | None = None,
                      content: bytes | None = None, timeout: float = 30.0) -> SapResponse:
        link = self._links.get(normalize_email(email))
        if link is None:
            raise SapUnreachable("Connect your machine in SAP Bridge, then try again.")
        call_id = str(uuid.uuid4())
        fut: asyncio.Future = asyncio.get_running_loop().create_future()
        link.pending[call_id] = fut
        frame = {
            "type": "request", "id": call_id, "method": method.upper(), "url": url, "headers": headers or {},
            "bodyB64": base64.b64encode(content or b"").decode("ascii"), "timeoutMs": int(timeout * 1000),
        }
        try:
            try:
                await self._send(link, frame)
            except Exception:  # noqa: BLE001 - a closed socket
                raise SapUnreachable("The SAP Bridge connection closed.") from None
            return await asyncio.wait_for(fut, timeout + self.timeout_grace)
        except asyncio.TimeoutError:
            raise SapUnreachable("The SAP Bridge machine did not answer in time.") from None
        finally:
            link.pending.pop(call_id, None)

    async def _send(self, link: _Link, frame: dict) -> None:
        async with link.lock:  # one writer on the socket at a time
            await link.ws.send_text(json.dumps(frame))

    async def _ping(self, link: _Link) -> None:
        """Keeps the line warm: proxies drop idle sockets."""
        try:
            while True:
                await asyncio.sleep(self.ping_interval)
                await self._send(link, {"type": "ping", "t": int(time.time() * 1000)})
        except Exception:  # noqa: BLE001 - the socket is gone; serve() cleans up
            return

    @staticmethod
    def _dispatch(link: _Link, raw: str) -> None:
        try:
            frame = json.loads(raw)
        except ValueError:
            return
        if not isinstance(frame, dict):
            return
        fut = link.pending.get(str(frame.get("id") or ""))
        if fut is None or fut.done():  # a pong, or a late answer to a call already given up on
            return
        if frame.get("type") == "response":
            try:
                status = int(frame.get("status"))
            except (TypeError, ValueError):
                status = 502
            headers = frame.get("headers") if isinstance(frame.get("headers"), dict) else {}
            try:
                content = base64.b64decode(frame.get("bodyB64") or "")
            except ValueError:
                content = b""
            fut.set_result(SapResponse(status, {str(k).lower(): str(v) for k, v in headers.items()}, content))
        elif frame.get("type") == "error":
            fut.set_exception(SapUnreachable(str(frame.get("message") or "The SAP Bridge could not carry the call.")))


def _parse_hello(raw: str) -> dict | None:
    try:
        hello = json.loads(raw)
    except ValueError:
        return None
    if not isinstance(hello, dict):
        return None
    email = normalize_email(hello.get("email"))
    if hello.get("type") != "hello" or not _EMAIL_RE.match(email):
        return None
    return {"email": email}


async def _reject(ws: WebSocket, code: str, message: str) -> None:
    try:
        await ws.send_text(json.dumps({"type": "reject", "code": code, "message": message}))
        await ws.close(1008)
    except Exception:  # noqa: BLE001
        pass


bridge_registry = BridgeRegistry()


# ---- the one entry point services use -----------------------------------------------------------------------------------------

class SapTransport:
    """Picks the road from the mode once. Services call send(); they never see which road carried it."""

    def __init__(self, *, mode: str, relay_url: str | None = None, bridge_user: str = "", verify: bool = True,
                 client: httpx.AsyncClient | None = None, registry: BridgeRegistry | None = None):
        self.mode = normalize_mode(mode)
        self.bridge_user = normalize_email(bridge_user)
        self.registry = registry or bridge_registry
        self._http = None
        if self.mode in ("direct", "relay"):
            relay = normalize_relay_url(relay_url) if self.mode == "relay" else None
            self._http = HttpTransport(self.mode, relay_url=relay, verify=verify, client=client)

    @classmethod
    def from_settings(cls, s: Any) -> "SapTransport":
        return cls(
            mode=s.sap_connection_mode,
            relay_url=s.sap_relay_url,
            bridge_user=s.sap_bridge_user,
            verify=s.sap_verify_ssl,
        )

    async def send(self, method: str, url: str, *, headers: dict | None = None, content: bytes | None = None,
                   timeout: float = 30.0, user_email: str | None = None) -> SapResponse:
        if self.mode == "bridge":
            email = self.registry.route_for(user_email, pinned=self.bridge_user)
            return await self.registry.request(email, method, url, headers=headers, content=content, timeout=timeout)
        return await self._http.send(method, url, headers=headers, content=content, timeout=timeout)


@lru_cache
def get_transport() -> SapTransport:
    """Built once from settings. Raises ConnectionModeError at start-up on a bad mode or relay URL."""
    from app.core.config import settings

    transport = SapTransport.from_settings(settings)
    log.info("SAP connection mode: %s", transport.mode)
    return transport
