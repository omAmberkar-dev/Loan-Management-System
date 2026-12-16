import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import create_app
from app.services import auth_service, captcha_service

CREDS = {
    "ananya.ops": ("MAKER", "MAKER"),
    "vikram.fin": ("CHECKER", "CHECKER"),
    "rohan.it": ("ADMIN", "ADMIN"),
}


@pytest.fixture()
def client():
    auth_service._failures.clear()
    return TestClient(create_app())


def _captcha(client):
    """A security code from the API, plus its answer read from the server's own store (the API never returns it)."""
    body = client.get("/api/auth/captcha").json()
    return body["captcha_id"], captcha_service._store[body["captcha_id"]][0]


def _login(client, username, password, **overrides):
    captcha_id, code = _captcha(client)
    payload = {"username": username, "password": password, "captcha_id": captcha_id, "captcha": code, **overrides}
    return client.post("/api/auth/login", json=payload)


def test_demo_user_signs_in_with_admin_rights(client):
    res = _login(client, "demo", "demo")
    assert res.status_code == 200
    user = res.json()["user"]
    assert user["role"] == "ADMIN" and user["grants"] == ["*:*"]
    assert "password" not in str(user).lower()
    assert "HttpOnly" in res.headers["set-cookie"]


def test_wrong_password_and_unknown_user_give_the_same_message(client):
    wrong = _login(client, "demo", "nope")
    unknown = _login(client, "nobody", "nope")
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["message"] == unknown.json()["message"]


def test_empty_fields_are_rejected(client):
    assert client.post("/api/auth/login", json={"username": "", "password": ""}).status_code == 422


def test_me_requires_a_session_then_returns_user_and_logout_clears_the_cookie(client):
    assert client.get("/api/auth/me").status_code == 401
    _login(client, "demo", "demo")
    assert client.get("/api/auth/me").json()["user"]["username"] == "demo"
    assert client.post("/api/auth/logout").status_code == 200
    assert client.get("/api/auth/me").status_code == 401


def test_a_forged_or_tampered_token_is_refused(client):
    _login(client, "demo", "demo")
    token = client.cookies.get("lmsc_session")
    for bad in (token[:-2] + "xx", "demo", "." + token.split(".")[1], token.split(".")[0] + ".AAAA"):
        client.cookies.clear()
        client.cookies.set("lmsc_session", bad, path="/api")
        assert client.get("/api/auth/me").status_code == 401


def test_an_old_session_expires(client, monkeypatch):
    _login(client, "demo", "demo")
    monkeypatch.setattr(settings, "session_max_hours", 0)
    assert client.get("/api/auth/me").status_code == 401


def test_account_locks_after_repeated_failures(client):
    for _ in range(5):
        assert _login(client, "demo", "bad").status_code == 401
    assert _login(client, "demo", "demo").status_code == 429


def test_users_list_shows_the_demo_user_to_an_admin(client):
    assert client.get("/api/users").status_code == 401
    _login(client, "demo", "demo")
    body = client.get("/api/users").json()
    assert [u["username"] for u in body["users"]] == ["demo"]
    assert {r["role"] for r in body["roles"]} == {"MAKER", "CHECKER", "ADMIN"}


def test_wrong_security_code_is_refused_before_the_password_is_checked(client):
    res = _login(client, "demo", "demo", captcha="zzzzz")
    assert res.status_code == 400
    assert res.json()["details"] == {"field": "captcha"}
    assert "set-cookie" not in res.headers


def test_security_code_is_case_sensitive_and_used_once(client):
    captcha_id, code = _captcha(client)
    body = {"username": "demo", "password": "demo", "captcha_id": captcha_id}
    assert client.post("/api/auth/login", json={**body, "captcha": code.swapcase()}).status_code == 400
    assert client.post("/api/auth/login", json={**body, "captcha": code}).status_code == 400  # already used up


def test_login_without_a_security_code_is_a_validation_error(client):
    res = client.post("/api/auth/login", json={"username": "demo", "password": "demo"})
    assert res.status_code == 422
