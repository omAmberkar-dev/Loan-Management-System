"""Sign-in, sessions and grants for the prototype.

Grants are `area:action` strings; `*` matches anything on either side, so the superuser grant is `*:*`.
They are derived from the role here. In the SAP build they come from the user's SAP authorisations.
"""

from __future__ import annotations

import secrets
from datetime import date, datetime, timedelta, timezone

from app.core import auth_store
from app.core.config import settings
from app.schemas.auth import CaptchaResponse
from app.services import captcha_service
from app.utils.errors import BadRequestError, ForbiddenError, TooManyAttemptsError, UnauthorizedError

MAX_FAILED_ATTEMPTS = 5
LOCK_MINUTES = 15

INVALID_CREDENTIALS = "Invalid username or password."

ROLE_GRANTS: dict[str, list[str]] = {
    "MAKER": ["*:view", "*:create", "*:edit", "*:submit", "*:return"],
    "CHECKER": ["*:view", "*:approve", "*:reject", "*:return", "*:reverse"],
    "ADMIN": ["*:*"],
}

ROLE_LABELS = {"MAKER": "Maker", "CHECKER": "Checker", "ADMIN": "Admin + Superuser"}


def has_grant(grants: list[str], area: str, action: str) -> bool:
    for grant in grants:
        g_area, _, g_action = grant.partition(":")
        if g_area in ("*", area) and g_action in ("*", action):
            return True
    return False


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(moment: datetime) -> str:
    return moment.isoformat()


def _public(row) -> dict:
    return {
        "username": row["username"],
        "name": row["display_name"],
        "role": row["role"],
        "roleLabel": ROLE_LABELS.get(row["role"], row["role"]),
        "grants": ROLE_GRANTS.get(row["role"], []),
        "validFrom": row["valid_from"],
        "validTo": row["valid_to"],
    }


def _check_validity(row) -> None:
    today = date.today().isoformat()
    if (row["valid_from"] and today < row["valid_from"]) or (row["valid_to"] and today > row["valid_to"]):
        raise ForbiddenError("Your access is not valid today. Contact your administrator.")


def login(username: str, password: str) -> tuple[dict, str]:
    """Check the credentials and open a session. Returns (user, session token)."""
    key = username.strip().lower()
    with auth_store.connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE username = ?", (key,)).fetchone()
        if row is None:
            auth_store.verify_password(password, auth_store.DUMMY_HASH)
            raise UnauthorizedError(INVALID_CREDENTIALS)

        if row["locked_until"] and _now() < datetime.fromisoformat(row["locked_until"]):
            raise TooManyAttemptsError("Too many failed attempts. Try again in a few minutes.")

        if not auth_store.verify_password(password, row["password_hash"]):
            failed = row["failed_count"] + 1
            locked_until = _iso(_now() + timedelta(minutes=LOCK_MINUTES)) if failed >= MAX_FAILED_ATTEMPTS else None
            conn.execute(
                "UPDATE users SET failed_count = ?, locked_until = ? WHERE username = ?",
                (0 if locked_until else failed, locked_until, key),
            )
            conn.commit()
            raise UnauthorizedError(INVALID_CREDENTIALS)

        _check_validity(row)
        conn.execute("UPDATE users SET failed_count = 0, locked_until = NULL WHERE username = ?", (key,))
        token = secrets.token_urlsafe(32)
        now = _iso(_now())
        conn.execute(
            "INSERT INTO sessions (token_hash, username, created_at, last_seen) VALUES (?, ?, ?, ?)",
            (auth_store.hash_token(token), key, now, now),
        )
        return _public(row), token


def user_from_token(token: str | None) -> dict | None:
    """The signed-in user for a session token, or None. Expired sessions are deleted; live ones slide."""
    if not token:
        return None
    token_hash = auth_store.hash_token(token)
    with auth_store.connect() as conn:
        session = conn.execute("SELECT * FROM sessions WHERE token_hash = ?", (token_hash,)).fetchone()
        if session is None:
            return None
        now = _now()
        idle_limit = datetime.fromisoformat(session["last_seen"]) + timedelta(minutes=settings.session_idle_minutes)
        hard_limit = datetime.fromisoformat(session["created_at"]) + timedelta(hours=settings.session_max_hours)
        row = conn.execute("SELECT * FROM users WHERE username = ?", (session["username"],)).fetchone()
        if now > idle_limit or now > hard_limit or row is None:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
            return None
        try:
            _check_validity(row)
        except ForbiddenError:
            conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
            return None
        conn.execute("UPDATE sessions SET last_seen = ? WHERE token_hash = ?", (_iso(now), token_hash))
        return _public(row)


def require_user(token: str | None) -> dict:
    user = user_from_token(token)
    if user is None:
        raise UnauthorizedError("Your session has ended. Sign in again.")
    return user


def logout(token: str | None) -> None:
    if not token:
        return
    with auth_store.connect() as conn:
        conn.execute("DELETE FROM sessions WHERE token_hash = ?", (auth_store.hash_token(token),))


def list_users(actor: dict) -> dict:
    """Users, roles and grants for the admin screen. Needs the users:manage grant."""
    if not has_grant(actor["grants"], "users", "manage"):
        raise ForbiddenError("You do not have access to Users & Roles.")
    with auth_store.connect() as conn:
        rows = conn.execute("SELECT * FROM users ORDER BY username").fetchall()
    return {
        "users": [_public(row) for row in rows],
        "roles": [{"role": r, "label": ROLE_LABELS[r], "grants": g} for r, g in ROLE_GRANTS.items()],
    }


def new_captcha() -> CaptchaResponse:
    return CaptchaResponse(**captcha_service.issue())


def check_captcha(captcha_id: str, captcha: str) -> None:
    """The security code is checked first and is used up whether or not it was right."""
    if not captcha_service.verify(captcha_id, captcha):
        raise BadRequestError("The security code is wrong or has expired. Enter the new code.", {"field": "captcha"})
