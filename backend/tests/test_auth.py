import pytest
from fastapi.testclient import TestClient

from app.core import auth_store
from app.core.config import settings
from app.main import create_app
from app.services import captcha_service

CREDS = {
    "ananya.ops": ("MAKER", "MAKER"),
    "vikram.fin": ("CHECKER", "CHECKER"),
    "rohan.it": ("ADMIN", "ADMIN"),
}


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "auth_db_path", str(tmp_path / "auth.db"))
    return TestClient(create_app())


def _captcha(client):
    """A security code from the API, plus its answer read from the server's own store (the API never returns it)."""
    body = client.get("/api/auth/captcha").json()
    return body["captcha_id"], captcha_service._store[body["captcha_id"]][0]


def _login(client, username, password, **overrides):
    captcha_id, code = _captcha(client)
    payload = {"username": username, "password": password, "captcha_id": captcha_id, "captcha": code, **overrides}
    return client.post("/api/auth/login", json=payload)


@pytest.mark.parametrize("username,expected", [(u, v[0]) for u, v in CREDS.items()])
def test_each_prototype_account_signs_in_with_its_role(client, username, expected):
    res = _login(client, username, CREDS[username][1])
    assert res.status_code == 200
    user = res.json()["user"]
    assert user["role"] == expected
    assert "password" not in str(user).lower()
    assert "HttpOnly" in res.headers["set-cookie"]


def test_admin_has_superuser_grant_and_others_do_not(client):
    assert _login(client, "rohan.it", "ADMIN").json()["user"]["grants"] == ["*:*"]
    client.cookies.clear()
    assert "*:*" not in _login(client, "ananya.ops", "MAKER").json()["user"]["grants"]


def test_wrong_password_and_unknown_user_give_the_same_message(client):
    wrong = _login(client, "ananya.ops", "nope")
    unknown = _login(client, "nobody", "nope")
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["message"] == unknown.json()["message"]


def test_empty_fields_are_rejected(client):
    assert client.post("/api/auth/login", json={"username": "", "password": ""}).status_code == 422


def test_me_requires_a_session_then_returns_user_and_logout_ends_it(client):
    assert client.get("/api/auth/me").status_code == 401
    _login(client, "vikram.fin", "CHECKER")
    assert client.get("/api/auth/me").json()["user"]["role"] == "CHECKER"
    assert client.post("/api/auth/logout").status_code == 200
    assert client.get("/api/auth/me").status_code == 401


def test_logout_invalidates_the_token_server_side(client):
    _login(client, "vikram.fin", "CHECKER")
    token = client.cookies.get("lmsc_session")
    client.post("/api/auth/logout")
    client.cookies.set("lmsc_session", token, path="/api")
    assert client.get("/api/auth/me").status_code == 401


def test_passwords_are_stored_hashed(client):
    _login(client, "ananya.ops", "MAKER")
    with auth_store.connect() as conn:
        stored = conn.execute("SELECT password_hash FROM users WHERE username='ananya.ops'").fetchone()[0]
    assert stored.startswith("scrypt$") and "MAKER" not in stored


def test_account_locks_after_repeated_failures(client):
    for _ in range(5):
        assert _login(client, "ananya.ops", "bad").status_code == 401
    assert _login(client, "ananya.ops", "MAKER").status_code == 429


def test_users_list_is_admin_only(client):
    _login(client, "ananya.ops", "MAKER")
    assert client.get("/api/users").status_code == 403
    client.cookies.clear()
    _login(client, "rohan.it", "ADMIN")
    body = client.get("/api/users").json()
    assert {u["username"] for u in body["users"]} == set(CREDS)
    assert {r["role"] for r in body["roles"]} == {"MAKER", "CHECKER", "ADMIN"}


def test_expired_validity_blocks_sign_in(client):
    _login(client, "ananya.ops", "MAKER")
    client.post("/api/auth/logout")
    with auth_store.connect() as conn:
        conn.execute("UPDATE users SET valid_to='2000-01-01' WHERE username='ananya.ops'")
    assert _login(client, "ananya.ops", "MAKER").status_code == 403


def test_idle_session_expires(client):
    _login(client, "ananya.ops", "MAKER")
    with auth_store.connect() as conn:
        conn.execute("UPDATE sessions SET last_seen='2000-01-01T00:00:00+00:00'")
    assert client.get("/api/auth/me").status_code == 401


def test_wrong_security_code_is_refused_before_the_password_is_checked(client):
    res = _login(client, "ananya.ops", "MAKER", captcha="zzzzz")
    assert res.status_code == 400
    assert res.json()["details"] == {"field": "captcha"}
    assert "set-cookie" not in res.headers


def test_security_code_is_case_sensitive_and_used_once(client):
    captcha_id, code = _captcha(client)
    body = {"username": "ananya.ops", "password": "MAKER", "captcha_id": captcha_id}
    assert client.post("/api/auth/login", json={**body, "captcha": code.swapcase()}).status_code == 400
    assert client.post("/api/auth/login", json={**body, "captcha": code}).status_code == 400  # already used up


def test_login_without_a_security_code_is_a_validation_error(client):
    res = client.post("/api/auth/login", json={"username": "ananya.ops", "password": "MAKER"})
    assert res.status_code == 422
