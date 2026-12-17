"""The /customers routes. SAP's CUSTOMER service is not published, so every call that gets past the session and grant checks answers 503."""

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.services import auth_service, captcha_service, customer_service


@pytest.fixture()
def api():
    auth_service._failures.clear()
    return TestClient(create_app())


def sign_in(api, user="demo", password="demo"):
    body = api.get("/api/auth/captcha").json()
    code = captcha_service._store[body["captcha_id"]][0]
    payload = {"username": user, "password": password, "captcha_id": body["captcha_id"], "captcha": code}
    assert api.post("/api/auth/login", json=payload).status_code == 200


CALLS = [
    ("get", "/api/customers", None),
    ("get", "/api/customers/1000000001", None),
    ("get", "/api/customers/1000000001/history", None),
    ("post", "/api/customers", {"payload": {"clientName1": "Test"}}),
    ("patch", "/api/customers/1000000001", {"payload": {"clientName1": "Test"}, "version": "1"}),
    ("post", "/api/customers/1000000001/actions/submit", {"remark": ""}),
]


@pytest.mark.parametrize("method,path,body", CALLS)
def test_every_call_needs_a_session(api, method, path, body):
    response = getattr(api, method)(path, **({"json": body} if body is not None else {}))
    assert response.status_code == 401


@pytest.mark.parametrize("method,path,body", CALLS)
def test_a_signed_in_admin_gets_a_plain_503_until_sap_publishes_the_service(api, method, path, body):
    sign_in(api)
    response = getattr(api, method)(path, **({"json": body} if body is not None else {}))
    assert response.status_code == 503
    assert response.json()["message"] == customer_service.NOT_PUBLISHED
    assert response.json()["details"]["code"] == "sap_service_unavailable"


def test_a_user_without_the_grant_is_refused_before_sap_is_asked(api, monkeypatch):
    sign_in(api)
    monkeypatch.setattr(auth_service, "require_user", lambda token: {"username": "x", "grants": ["customer:view"]})
    assert api.post("/api/customers", json={"payload": {}}).status_code == 403
    assert api.patch("/api/customers/1", json={"payload": {}}).status_code == 403
    assert api.get("/api/customers").status_code == 503  # view is allowed, SAP is not ready


def test_a_bad_body_is_a_validation_error(api):
    sign_in(api)
    assert api.post("/api/customers", json={"version": 1}).status_code == 422
    assert api.post("/api/customers/1/actions/reject", json={"remark": "x" * 501}).status_code == 422
