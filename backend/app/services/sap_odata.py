"""The plumbing every SAP OData call of the backend goes through: the address of an entity set comes from the endpoint map in SAP,
then one CSRF fetch (for a write) and one call. Stores nothing.

Where to call is data, not code: every service address is a row of the endpoint map (table ZFS_LMSW_T010), edited only on the admin
URL settings page. The id of each address the backend uses is in app/integrations/sap/endpoints.py.
"""

import json
import re

from app.core.config import settings
from app.integrations.sap import endpoint_map, loan
from app.integrations.sap.transport import SapUnreachable, get_transport
from app.services.sap_service import _basic_auth_header
from app.utils.errors import ApiError, BadRequestError, ServiceUnavailableError, UpstreamUnavailableError

_COOKIE_SPLIT = re.compile(r"\n|,\s*(?=[A-Za-z0-9_.\-]+=)")


def _cookie_header(set_cookie: str) -> str:
    """The name=value pairs of a merged Set-Cookie header, as a Cookie header. Attributes are dropped.
    SAP Bridge joins several cookies with a newline; an HTTP client joins them with a comma."""
    pairs = [part.split(";", 1)[0].strip() for part in _COOKIE_SPLIT.split(set_cookie or "")]
    return "; ".join(p for p in pairs if "=" in p)


def sap_message(raw: bytes, fallback: str) -> str:
    """SAP's own words from an OData V4 error body, else the fallback."""
    try:
        error = json.loads(raw.decode("utf-8", errors="replace")).get("error", {})
    except (ValueError, AttributeError):
        return fallback
    message = error.get("message")
    text = message.get("value") if isinstance(message, dict) else message
    details = [str(d.get("message", "")).strip() for d in error.get("details") or [] if isinstance(d, dict)]
    parts = [str(text or "").strip(), *[d for d in details if d and d != text]]
    return " ".join(p for p in parts if p) or fallback


def sap_codes(raw: bytes) -> list[str]:
    """The error code and every detail code of an OData V4 error body."""
    try:
        error = json.loads(raw.decode("utf-8", errors="replace")).get("error", {})
    except (ValueError, AttributeError):
        return []
    return [str(error.get("code", "")), *[str(d.get("code", "")) for d in error.get("details") or [] if isinstance(d, dict)]]


def _url(path: str, query: str = "") -> str:
    return f"{settings.sap_base_url.rstrip('/')}{path}?sap-client={settings.sap_client}{query}"


def root_of(route: str) -> str:
    """The service root of an entity set address: the address without its last segment (the entity set's name)."""
    return route.rstrip("/").rsplit("/", 1)[0] + "/"


async def route_of(target: str, user_email: str | None = None) -> str:
    """The address of an entity set. `target` is an id of the endpoint map (table ZFS_LMSW_T010), whose row holds the address,
    or an address itself (it starts with /): only the endpoint map's own address is kept in code.
    Read from SAP on every call: nothing is cached here."""
    if target.startswith("/"):
        return target
    try:
        response = await get_transport().send(
            "GET", _url(f"{endpoint_map.MAP_ROUTE}{endpoint_map.key_suffix(target)}"),
            headers={**_basic_auth_header(), "Accept": loan.JSON_TYPE}, timeout=settings.sap_timeout_seconds, user_email=user_email,
        )
    except SapUnreachable as err:
        raise UpstreamUnavailableError(err.reason) from err
    if response.status_code == 404:
        raise ServiceUnavailableError(f"The address {target} is not in the endpoint map. An admin adds it on URL settings.")
    if response.status_code != 200:
        raise UpstreamUnavailableError(sap_message(response.content, f"SAP did not return the address {target} (HTTP {response.status_code})."))
    try:
        row = response.json()
    except ValueError as err:
        raise UpstreamUnavailableError(f"SAP returned the address {target} in a form that could not be read.") from err
    route = str(row.get("Route") or "").strip()
    if not row.get("IsActive") or not route.startswith("/"):
        raise ServiceUnavailableError(f"The address {target} is switched off or empty in the endpoint map. An admin fixes it on URL settings.")
    return route


async def _csrf(root: str, user_email: str | None) -> dict:
    """The write headers: one CSRF fetch on the service root, with the session cookies it was issued for."""
    transport = get_transport()
    if transport.mode != "bridge" and not settings.sap_base_url:
        raise ServiceUnavailableError("SAP is not set up for this environment.")
    auth = _basic_auth_header()
    # SAP refuses a write without a CSRF token (and the session cookie it was issued for).
    probe = await transport.send(
        "GET", _url(root), headers={**auth, "X-CSRF-Token": "Fetch"},
        timeout=settings.sap_timeout_seconds, user_email=user_email,
    )
    token = probe.headers.get("x-csrf-token", "")
    if not token or token.lower() == "required":
        raise UpstreamUnavailableError("SAP did not give a security token, so nothing was sent.")
    headers = {**auth, "X-CSRF-Token": token, "Content-Type": loan.JSON_TYPE, "Accept": loan.JSON_TYPE}
    if cookie := _cookie_header(probe.headers.get("set-cookie", "")):
        headers["Cookie"] = cookie
    return headers


async def _write(target: str, method: str, suffix: str, payload: dict | None, user_email: str | None, *, if_match: str | None = None):
    """One CSRF fetch then one POST, PATCH or DELETE (a DELETE sends no body). `target` names the entity set (an endpoint map id)
    and `suffix` is what follows its address: a key, or a key and an action. Raises SapUnreachable when SAP does not answer."""
    route = await route_of(target, user_email)
    headers = await _csrf(root_of(route), user_email)
    if if_match:
        headers["If-Match"] = if_match
    return await get_transport().send(
        method, _url(route + suffix), headers=headers, content=None if payload is None else json.dumps(payload).encode("utf-8"),
        timeout=settings.sap_timeout_seconds, user_email=user_email,
    )


async def _act(target: str, key: str, action: str, payload: dict, user_email: str | None, *, if_match: str | None = None):
    """One bound action on one row (a key of the entity set at `target`): one CSRF fetch, then one POST that is never retried.
    The action's qualified name follows the service's address, so a new service address in the endpoint map needs no change here."""
    route = await route_of(target, user_email)
    return await _write(route, "POST", f"{key}/{loan.action_name(route, action)}", payload, user_email, if_match=if_match)


async def _read(target: str, suffix: str, query: str, user_email: str | None):
    route = await route_of(target, user_email)
    return await get_transport().send(
        "GET", _url(route + suffix, query), headers={**_basic_auth_header(), "Accept": loan.JSON_TYPE},
        timeout=settings.sap_timeout_seconds, user_email=user_email,
    )


def _refusal(response, fallback: str) -> ApiError:
    message = sap_message(response.content, fallback)
    # A 4xx is SAP refusing what was sent (the user can fix it); anything else is SAP failing.
    return (BadRequestError if 400 <= response.status_code < 500 else UpstreamUnavailableError)(message)


def _unreachable(err: SapUnreachable, doing: str, check: str) -> UpstreamUnavailableError:
    return UpstreamUnavailableError(f"{err.reason} SAP may still have {doing}: {check}")
