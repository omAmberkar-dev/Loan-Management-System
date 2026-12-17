"""/api/admin/endpoints: the endpoint map kept in the SAP endpoint service (entity set Endpoints, table ZFS_LMSW_T010)."""

import json

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.core.config import settings
from app.main import create_app
from sap_stub import install
from app.services import auth_service, captcha_service, sanction_service

ROW = {"@odata.etag": 'W/"t1"', "EndpointId": "LN001", "Route": "/sap/opu/odata4/sap/zfs_lmsw_sb_loan_o4/srvd_a2x/sap/zfs_lmsw_sd_loan/0001/", "IsActive": True}


@pytest.fixture()
def api():
    auth_service._failures.clear()
    return TestClient(create_app())


def sign_in(api):
    body = api.get("/api/auth/captcha").json()
    code = captcha_service._store[body["captcha_id"]][0]
    payload = {"username": "demo", "password": "demo", "captcha_id": body["captcha_id"], "captcha": code}
    assert api.post("/api/auth/login", json=payload).status_code == 200


def use_sap(monkeypatch, routes):
    seen = {}

    def handler(request):
        path = request.url.path
        if request.method == "GET" and path.endswith("/0001/"):
            return httpx.Response(200, headers=[("x-csrf-token", "TOKEN1"), ("set-cookie", "SAP_SESSIONID_X=abc; path=/")])
        key = f"{request.method} {path.split('/0001/')[-1]}"
        seen.setdefault(key, []).append({
            "url": str(request.url), "headers": dict(request.headers), "content": request.content,
            "body": json.loads(request.content) if request.content else None,
        })
        for needle, reply in sorted(routes.items(), key=lambda kv: -len(kv[0])):
            if needle in key:
                return reply
        return httpx.Response(404)

    install(monkeypatch, handler)
    monkeypatch.setattr(settings, "sap_base_url", "https://sap-host.example:44300")
    monkeypatch.setattr(settings, "sap_username", "FS_TEST")
    monkeypatch.setattr(settings, "sap_password", SecretStr("not-a-real-secret"))
    return seen


def test_every_call_needs_a_session(api):
    assert api.get("/api/admin/endpoints").status_code == 401
    assert api.post("/api/admin/endpoints", json={"endpointId": "A", "route": "/sap/x"}).status_code == 401
    assert api.patch("/api/admin/endpoints/A", json={"route": "/sap/x", "isActive": True, "version": "v"}).status_code == 401
    assert api.request("DELETE", "/api/admin/endpoints/A", json={"version": "v"}).status_code == 401


def test_the_list_reads_the_endpoint_service_and_tells_the_kinds_apart(api, monkeypatch):
    rows = {"value": [ROW, {**ROW, "EndpointId": "PR001", "Route": "https://prices.example/api", "IsActive": False}, {**ROW, "EndpointId": "X", "Route": "relative"}]}
    seen = use_sap(monkeypatch, {"GET Endpoints": httpx.Response(200, json=rows)})
    sign_in(api)

    response = api.get("/api/admin/endpoints")

    assert response.status_code == 200
    first, second, third = response.json()["endpoints"]
    assert first == {"endpointId": "LN001", "route": ROW["Route"], "isActive": True, "kind": "odata", "version": 'W/"t1"'}
    assert second["kind"] == "external" and second["isActive"] is False
    assert third["kind"] == "other"
    assert "zfs_lmsw_sd_endpoint/0001/Endpoints" in seen["GET Endpoints"][0]["url"]
    # LN001 is in this answer; the application's other ids are offered as missing, each with its starting address.
    missing = {m["endpointId"]: m for m in response.json()["missing"]}
    assert set(missing) == {"LN002", "TR001", "TR002", "LK001", "LK002", "LK003", "LK004"}
    assert missing["TR001"]["route"].endswith("/zfs_sd_trmfac/0001/Facility") and missing["TR001"]["purpose"]


def test_an_address_is_added(api, monkeypatch):
    seen = use_sap(monkeypatch, {"POST Endpoints": httpx.Response(201, json=ROW)})
    sign_in(api)

    response = api.post("/api/admin/endpoints", json={"endpointId": "LN001", "route": f" {ROW['Route']} ", "isActive": True})

    assert response.status_code == 201
    assert response.json()["endpointId"] == "LN001"
    call = seen["POST Endpoints"][0]
    assert call["body"] == {"EndpointId": "LN001", "Route": ROW["Route"], "IsActive": True}
    assert call["headers"]["x-csrf-token"] == "TOKEN1"


def test_an_existing_id_is_refused_in_plain_words(api, monkeypatch):
    use_sap(monkeypatch, {"POST Endpoints": httpx.Response(409, json={"error": {"code": "X", "message": "Duplicate key"}})})
    sign_in(api)

    response = api.post("/api/admin/endpoints", json={"endpointId": "LN001", "route": "/sap/x"})

    assert response.status_code == 400
    assert "already exists" in response.json()["message"]


def test_bad_input_is_refused_before_sap(api, monkeypatch):
    seen = use_sap(monkeypatch, {})
    sign_in(api)

    assert api.post("/api/admin/endpoints", json={"endpointId": "has space", "route": "/sap/x"}).status_code == 422
    assert api.post("/api/admin/endpoints", json={"endpointId": "A", "route": ""}).status_code == 422
    assert api.post("/api/admin/endpoints", json={"endpointId": "", "route": "/sap/x"}).status_code == 422
    assert seen == {}


def test_a_change_carries_the_etag(api, monkeypatch):
    seen = use_sap(monkeypatch, {"PATCH Endpoints(": httpx.Response(200, json={**ROW, "@odata.etag": 'W/"t2"', "IsActive": False})})
    sign_in(api)

    response = api.patch("/api/admin/endpoints/LN001", json={"route": "/sap/new", "isActive": False, "version": 'W/"t1"'})

    assert response.status_code == 200
    assert response.json()["version"] == 'W/"t2"' and response.json()["isActive"] is False
    call = seen["PATCH Endpoints(EndpointId='LN001')"][0]
    assert call["headers"]["if-match"] == 'W/"t1"'
    assert call["body"] == {"Route": "/sap/new", "IsActive": False}


def test_a_row_changed_meanwhile_is_a_conflict(api, monkeypatch):
    use_sap(monkeypatch, {"PATCH Endpoints(": httpx.Response(412, json={"error": {"code": "X", "message": "Precondition failed"}})})
    sign_in(api)

    response = api.patch("/api/admin/endpoints/LN001", json={"route": "/sap/new", "isActive": True, "version": "old"})

    assert response.status_code == 409
    assert "changed by someone else" in response.json()["message"]


def test_a_delete_sends_no_body_and_the_etag(api, monkeypatch):
    seen = use_sap(monkeypatch, {"DELETE Endpoints(": httpx.Response(204)})
    sign_in(api)

    response = api.request("DELETE", "/api/admin/endpoints/LN001", json={"version": 'W/"t1"'})

    assert response.status_code == 204
    call = seen["DELETE Endpoints(EndpointId='LN001')"][0]
    assert call["headers"]["if-match"] == 'W/"t1"' and call["content"] == b""


def test_an_id_with_a_quote_cannot_break_out_of_the_key(api, monkeypatch):
    seen = use_sap(monkeypatch, {"DELETE Endpoints(": httpx.Response(204)})
    sign_in(api)

    api.request("DELETE", "/api/admin/endpoints/A'B", json={"version": "v"})

    assert next(iter(seen)).startswith("DELETE Endpoints(EndpointId='A''B')")


def test_only_an_admin_may_use_it(api, monkeypatch):
    seen = use_sap(monkeypatch, {})
    sign_in(api)
    monkeypatch.setattr(auth_service, "has_grant", lambda grants, area, action: False)

    assert api.get("/api/admin/endpoints").status_code == 403
    assert api.post("/api/admin/endpoints", json={"endpointId": "A", "route": "/sap/x"}).status_code == 403
    assert seen == {}
