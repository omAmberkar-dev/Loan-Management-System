"""Where the backend calls is read from the endpoint map in SAP (table ZFS_LMSW_T010) on every call, never kept in code."""

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

import sap_stub
from app.core.config import settings
from app.integrations.sap import endpoint_map as em
from app.integrations.sap import endpoints as ep
from app.main import create_app
from app.services import auth_service, captcha_service
from sap_stub import install

FORM = {"companyCode": "9990", "customerId": "0000100001", "productType": "20A", "productCategory": "LOAN", "startDate": "2026-12-01", "limitAmount": "1000"}


@pytest.fixture()
def api(monkeypatch):
    auth_service._failures.clear()
    monkeypatch.setattr(settings, "sap_base_url", "https://sap-host.example:44300")
    monkeypatch.setattr(settings, "sap_username", "FS_TEST")
    monkeypatch.setattr(settings, "sap_password", SecretStr("not-a-real-secret"))
    monkeypatch.setattr(sap_stub, "ROUTES", dict(ep.DEFAULTS))
    client = TestClient(create_app())
    body = client.get("/api/auth/captcha").json()
    code = captcha_service._store[body["captcha_id"]][0]
    login = {"username": "demo", "password": "demo", "captcha_id": body["captcha_id"], "captcha": code}
    assert client.post("/api/auth/login", json=login).status_code == 200
    return client


def test_every_address_the_backend_uses_has_a_default_for_a_new_map():
    used = {ep.SANCTIONS, ep.DRAWDOWNS, ep.FACILITY, ep.INSTRUMENT, ep.COMPANY_CODES, ep.BUSINESS_PARTNERS, ep.PRODUCT_TYPES, ep.FEE_FLOW_TYPES}
    assert used == set(ep.DEFAULTS)
    assert all(len(i) == 5 for i in used)  # the map's id is 5 characters
    assert em.MAP_ROUTE.endswith("/zfs_lmsw_sd_endpoint/0001/Endpoints")


def test_the_address_comes_from_the_map_not_from_code(api, monkeypatch):
    seen = []
    monkeypatch.setitem(sap_stub.ROUTES, ep.SANCTIONS, "/sap/opu/odata4/sap/moved_service/0001/Sanctions")
    install(monkeypatch, lambda r: seen.append(str(r.url)) or httpx.Response(200, json={"value": []}))

    assert api.get("/api/sanctions").status_code == 200

    assert any("/moved_service/0001/Sanctions" in u for u in seen)
    assert not any("zfs_lmsw_sd_loan" in u for u in seen)


def test_the_map_is_read_on_every_call_so_an_edit_takes_effect_at_once(api, monkeypatch):
    seen = []
    install(monkeypatch, lambda r: seen.append(str(r.url)) or httpx.Response(200, json={"value": []}))
    api.get("/api/sanctions")
    monkeypatch.setitem(sap_stub.ROUTES, ep.SANCTIONS, "/sap/opu/odata4/sap/second/0001/Sanctions")
    api.get("/api/sanctions")

    assert "zfs_lmsw_sd_loan" in seen[0] and "/second/0001/Sanctions" in seen[1]


def test_an_address_missing_from_the_map_says_so_in_plain_words(api, monkeypatch):
    monkeypatch.delitem(sap_stub.ROUTES, ep.SANCTIONS)
    install(monkeypatch, lambda r: httpx.Response(200, json={"value": []}))

    response = api.get("/api/sanctions")

    assert response.status_code == 503
    assert "LN001 is not in the endpoint map" in response.json()["message"]


def test_a_switched_off_address_is_not_called(api, monkeypatch):
    calls = []

    def off(request):
        calls.append(request)
        return httpx.Response(200, json={"EndpointId": "LN001", "Route": "/sap/x/0001/Sanctions", "IsActive": False})

    from app.integrations.sap.transport import SapTransport
    from app.services import lookup_service, sap_odata

    transport = SapTransport(mode="direct", client=httpx.AsyncClient(transport=httpx.MockTransport(off)))
    monkeypatch.setattr(sap_odata, "get_transport", lambda: transport)
    monkeypatch.setattr(lookup_service, "get_transport", lambda: transport)

    response = api.get("/api/sanctions")

    assert response.status_code == 503
    assert "switched off or empty" in response.json()["message"]
    assert len(calls) == 1  # only the map was asked: the switched-off address was never called


def test_a_lookup_list_takes_its_address_from_the_map_too(api, monkeypatch):
    seen = []
    monkeypatch.setitem(sap_stub.ROUTES, ep.COMPANY_CODES, "/sap/opu/odata/sap/MOVED_SRV/A_CompanyCode")
    install(monkeypatch, lambda r: seen.append(str(r.url)) or httpx.Response(200, json={"d": {"results": []}}))

    assert api.get("/api/lookups/company-codes").status_code == 200

    assert any("/MOVED_SRV/A_CompanyCode" in u for u in seen)
