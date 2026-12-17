"""The /lookups routes: a signed-in user gets code and text pairs read from SAP's OData services."""

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.core.config import settings
from app.integrations.sap.services import get_lookup_service, lookup_names
from app.integrations.sap.transport import SapTransport
from app.main import create_app
from app.services import auth_service, captcha_service, lookup_service


@pytest.fixture()
def api():
    auth_service._failures.clear()
    return TestClient(create_app())


def sign_in(api):
    body = api.get("/api/auth/captcha").json()
    code = captcha_service._store[body["captcha_id"]][0]
    payload = {"username": "demo", "password": "demo", "captcha_id": body["captcha_id"], "captcha": code}
    assert api.post("/api/auth/login", json=payload).status_code == 200


def use_sap(monkeypatch, handler):
    transport = SapTransport(mode="direct", client=httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    monkeypatch.setattr(lookup_service, "get_transport", lambda: transport)
    monkeypatch.setattr(settings, "sap_base_url", "https://sap-host.example:44300")
    monkeypatch.setattr(settings, "sap_username", "FS_TEST")
    monkeypatch.setattr(settings, "sap_password", SecretStr("not-a-real-secret"))


def test_the_registry_holds_the_sheet_services():
    assert lookup_names() == ["business-partners", "company-codes", "product-types"]
    assert get_lookup_service("company-codes").path == "/sap/opu/odata/sap/API_COMPANYCODE_SRV/A_CompanyCode"
    assert get_lookup_service("business-partners").path == "/sap/opu/odata/SAP/API_BUSINESS_PARTNER/A_BusinessPartner"


def test_it_needs_a_session(api):
    assert api.get("/api/lookups/company-codes").status_code == 401


def test_a_list_comes_back_as_code_and_text(api, monkeypatch):
    seen = {}

    def handler(request):
        seen["url"] = str(request.url)
        return httpx.Response(200, json={"d": {"results": [
            {"CompanyCode": "9990", "CompanyCodeName": "FS Test Co"},
            {"CompanyCode": "1000", "CompanyCodeName": "FS Main"},
            {"CompanyCode": "", "CompanyCodeName": "No code"},
        ]}})

    use_sap(monkeypatch, handler)
    sign_in(api)

    response = api.get("/api/lookups/company-codes")

    assert response.status_code == 200
    assert response.json() == {"items": [{"code": "1000", "desc": "FS Main"}, {"code": "9990", "desc": "FS Test Co"}]}
    assert "API_COMPANYCODE_SRV/A_CompanyCode" in seen["url"]
    assert "sap-host" not in response.text


def test_an_odata_v4_list_reads_value_rows(api, monkeypatch):
    seen = {}

    def handler(request):
        seen["url"] = str(request.url)
        return httpx.Response(200, json={"value": [
            {"ProductType": "710", "ProductTypeName": "Loan"},
            {"ProductType": "520", "ProductTypeName": "Debenture"},
        ]})

    use_sap(monkeypatch, handler)
    sign_in(api)

    response = api.get("/api/lookups/product-types")

    assert response.json() == {"items": [{"code": "520", "desc": "Debenture"}, {"code": "710", "desc": "Loan"}]}
    assert "zfs_sd_trmmaster/0001/ProductType" in seen["url"]
    assert "$format" not in seen["url"]


def test_an_unknown_list_is_not_found(api, monkeypatch):
    use_sap(monkeypatch, lambda r: httpx.Response(200, json={}))
    sign_in(api)

    assert api.get("/api/lookups/interest-types").status_code == 404


def test_a_sap_error_answers_502(api, monkeypatch):
    use_sap(monkeypatch, lambda r: httpx.Response(500))
    sign_in(api)

    assert api.get("/api/lookups/business-partners").status_code == 502


def test_an_unreadable_answer_answers_502(api, monkeypatch):
    use_sap(monkeypatch, lambda r: httpx.Response(200, content=b"not json"))
    sign_in(api)

    assert api.get("/api/lookups/company-codes").status_code == 502
