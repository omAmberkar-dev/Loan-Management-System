"""Local sign-in store (SQLite): users and sessions only.

This is prototype identity storage. It holds no business data. When LMS Central is wired to SAP the
users, roles and sessions come from SAP and this module goes away; `auth_service` is the only caller.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from app.core.config import settings

# Prototype accounts required by the brief. The passwords are hashed before they are stored and the
# frontend never sees them. They are seeded only while SEED_DEMO_USERS is true.
SEED_USERS = (
    ("ananya.ops", "Ananya (Operations)", "MAKER", "MAKER"),
    ("vikram.fin", "Vikram (Finance)", "CHECKER", "CHECKER"),
    ("rohan.it", "Rohan (IT)", "ADMIN", "ADMIN"),
)

_SCRYPT_N, _SCRYPT_R, _SCRYPT_P = 2**14, 8, 1

_SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    username       TEXT PRIMARY KEY,
    display_name   TEXT NOT NULL,
    role           TEXT NOT NULL,
    password_hash  TEXT NOT NULL,
    valid_from     TEXT,
    valid_to       TEXT,
    failed_count   INTEGER NOT NULL DEFAULT 0,
    locked_until   TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash  TEXT PRIMARY KEY,
    username    TEXT NOT NULL REFERENCES users(username),
    created_at  TEXT NOT NULL,
    last_seen   TEXT NOT NULL
);
"""


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_SCRYPT_N, r=_SCRYPT_R, p=_SCRYPT_P)
    return "scrypt${}${}".format(base64.b64encode(salt).decode(), base64.b64encode(digest).decode())


def verify_password(password: str, stored: str) -> bool:
    try:
        _, salt_b64, digest_b64 = stored.split("$")
        salt, expected = base64.b64decode(salt_b64), base64.b64decode(digest_b64)
        actual = hashlib.scrypt(password.encode(), salt=salt, n=_SCRYPT_N, r=_SCRYPT_R, p=_SCRYPT_P)
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual, expected)


# Verified against when the username does not exist, so a miss costs the same time as a wrong password.
DUMMY_HASH = hash_password(secrets.token_urlsafe(16))


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


_ready: set[str] = set()


def _init(conn: sqlite3.Connection) -> None:
    """Create the tables and, outside production, the three prototype accounts."""
    conn.executescript(_SCHEMA)
    if settings.seed_demo_users and not settings.is_production:
        for username, name, role, password in SEED_USERS:
            exists = conn.execute("SELECT 1 FROM users WHERE username = ?", (username,)).fetchone()
            if not exists:
                conn.execute(
                    "INSERT INTO users (username, display_name, role, password_hash) VALUES (?, ?, ?, ?)",
                    (username, name, role, hash_password(password)),
                )


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    """Open the store. The first open of a database file creates and seeds it, so app/main.py is untouched."""
    path = Path(settings.auth_db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    try:
        if str(path) not in _ready:
            _init(conn)
            conn.commit()
            _ready.add(str(path))
        yield conn
        conn.commit()
    finally:
        conn.close()
