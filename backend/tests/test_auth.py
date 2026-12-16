from fastapi.testclient import TestClient

from app.main import create_app
from app.services import captcha_service


def new_captcha(client):
    """A security code from the API, plus its answer read from the server's own store (the API never returns it)."""
    body = client.get("/api/auth/captcha").json()
    return body["captcha_id"], captcha_service._store[body["captcha_id"]][0]


def login(body=None, *, with_captcha=True, **overrides):
    client = TestClient(create_app())
    payload = {"username": "admin", "password": "Admin@123", **(body or {})}
    if with_captcha:
        captcha_id, code = new_captcha(client)
        payload = {"captcha_id": captcha_id, "captcha": code, **payload}
    payload.update(overrides)
    return client.post("/api/auth/login", json=payload)


def test_default_user_can_sign_in():
    response = login()

    assert response.status_code == 200
    user = response.json()["user"]
    assert user["username"] == "admin"
    assert "password" not in response.text


def test_wrong_password_is_refused_with_401():
    response = login({"password": "wrong"})

    assert response.status_code == 401
    assert response.json()["message"].startswith("Wrong user id or password")


def test_unknown_user_gets_the_same_message():
    response = login({"username": "nobody"})

    assert response.status_code == 401
    assert response.json()["message"].startswith("Wrong user id or password")


def test_empty_fields_are_a_validation_error():
    response = login({"username": "", "password": ""}, with_captcha=False, captcha_id="x", captcha="y")

    assert response.status_code == 422
    assert response.json()["message"] == "Validation failed"


def test_wrong_security_code_is_refused_before_the_password_is_checked():
    response = login(captcha="zzzzz")

    assert response.status_code == 400
    assert response.json()["details"] == {"field": "captcha"}


def test_security_code_is_case_sensitive():
    client = TestClient(create_app())
    captcha_id, code = new_captcha(client)

    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "Admin@123", "captcha_id": captcha_id, "captcha": code.swapcase()},
    )

    assert response.status_code == 400


def test_login_without_a_security_code_is_a_validation_error():
    response = TestClient(create_app()).post("/api/auth/login", json={"username": "admin", "password": "Admin@123"})

    assert response.status_code == 422
