"""Sign-in, sessions and grants for the demo build. Nothing is stored.

There is one demo user, defined below. A session is a signed token in the cookie (no session table), so the server keeps no
state and needs no database. When the Loan Management System is wired to SAP, the sign-in check, the roles and the grants come from SAP and
`DEMO_USER`, `_sign` and `_unsign` go away.

Grants are `area:action` strings; `*` matches anything on either side, so the superuser grant is `*:*`.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from datetime import datetime, timedelta, timezone

from app.core.config import settings
from app.schemas.auth import CaptchaResponse
from app.services import captcha_service
from app.utils.errors import BadRequestError, ForbiddenError, TooManyAttemptsError, UnauthorizedError

MAX_FAILED_ATTEMPTS = 5
LOCK_MINUTES = 15

INVALID_CREDENTIALS = "Invalid username or password."

# The one demo account. Replaced by SAP sign-in later.
DEMO_USER = {"username": "demo", "password": "demo", "name": "Demo User", "role": "ADMIN"}

ROLE_GRANTS: dict[str, list[str]] = {
    "MAKER": ["*:view", "*:create", "*:edit", "*:submit", "*:return"],
    "CHECKER": ["*:view", "*:approve", "*:reject", "*:return", "*:reverse"],
    "ADMIN": ["*:*"],
}

ROLE_LABELS = {"MAKER": "Maker", "CHECKER": "Checker", "ADMIN": "Admin + Superuser"}

# Signs the session cookie. SESSION_SECRET keeps sessions across restarts; without it a new key is made at start-up and
# everyone signs in again after a restart.
_KEY = (settings.session_secret.get_secret_value() or secrets.token_urlsafe(32)).encode()

# Failed sign-ins per username, in memory only: username -> (count, locked_until).
_failures: dict[str, tuple[int, datetime | None]] = {}


def has_grant(grants: list[str], area: str, action: str) -> bool:
    for grant in grants:
        g_area, _, g_action = grant.partition(":")
        if g_area in ("*", area) and g_action in ("*", action):
            return True
    return False


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _public() -> dict:
    role = DEMO_USER["role"]
    return {
        "username": DEMO_USER["username"],
        "name": DEMO_USER["name"],
        "role": role,
        "roleLabel": ROLE_LABELS[role],
        "grants": ROLE_GRANTS[role],
        "validFrom": None,
        "validTo": None,
    }


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def _sign(username: str) -> str:
    body = _b64(json.dumps({"u": username, "iat": int(time.time())}).encode())
    return f"{body}.{_b64(hmac.new(_KEY, body.encode(), hashlib.sha256).digest())}"


def _unsign(token: str) -> str | None:
    """The username in a token that is genuine and within its lifetime, else None."""
    body, _, signature = token.partition(".")
    expected = _b64(hmac.new(_KEY, body.encode(), hashlib.sha256).digest())
    if not (token.isascii() and hmac.compare_digest(signature, expected)):
        return None
    try:
        data = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
    except ValueError:
        return None
    if time.time() - int(data.get("iat", 0)) > settings.session_max_hours * 3600:
        return None
    return data.get("u")


def login(username: str, password: str) -> tuple[dict, str]:
    """Check the credentials and open a session. Returns (user, session token)."""
    key = username.strip().lower()
    count, locked_until = _failures.get(key, (0, None))
    if locked_until and _now() < locked_until:
        raise TooManyAttemptsError("Too many failed attempts. Try again in a few minutes.")

    ok = key == DEMO_USER["username"] and hmac.compare_digest(password.encode(), DEMO_USER["password"].encode())
    if not ok:
        count += 1
        locked = _now() + timedelta(minutes=LOCK_MINUTES) if count >= MAX_FAILED_ATTEMPTS else None
        _failures[key] = (0 if locked else count, locked)
        raise UnauthorizedError(INVALID_CREDENTIALS)

    _failures.pop(key, None)
    return _public(), _sign(key)


def user_from_token(token: str | None) -> dict | None:
    """The signed-in user for a session token, or None."""
    if not token or _unsign(token) != DEMO_USER["username"]:
        return None
    return _public()


def require_user(token: str | None) -> dict:
    user = user_from_token(token)
    if user is None:
        raise UnauthorizedError("Your session has ended. Sign in again.")
    return user


def logout(token: str | None) -> None:
    """Nothing to end on the server: the controller clears the cookie."""


def list_users(actor: dict) -> dict:
    """Users, roles and grants for the admin screen. Needs the users:manage grant."""
    if not has_grant(actor["grants"], "users", "manage"):
        raise ForbiddenError("You do not have access to Users & Roles.")
    return {
        "users": [_public()],
        "roles": [{"role": r, "label": ROLE_LABELS[r], "grants": g} for r, g in ROLE_GRANTS.items()],
    }


def new_captcha() -> CaptchaResponse:
    return CaptchaResponse(**captcha_service.issue())


def check_captcha(captcha_id: str, captcha: str) -> None:
    """The security code is checked first and is used up whether or not it was right."""
    if not captcha_service.verify(captcha_id, captcha):
        raise BadRequestError("The security code is wrong or has expired. Enter the new code.", {"field": "captcha"})
