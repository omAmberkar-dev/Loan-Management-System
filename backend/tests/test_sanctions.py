"""/api/sanctions: the maker saves and submits a row of the loan service; SAP's approve action makes the Facility."""

import json

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.core.config import settings
from app.main import create_app
from sap_stub import install
from app.services import auth_service, captcha_service, sanction_service, sap_odata

FORM = {
    "companyCode": "9990", "customerId": "0000100001", "productType": "20A", "productCategory": "LOAN",
    "startDate": "2026-12-01", "endDate": "2027-11-30", "limitAmount": "5000000",
    "penalCharges": "2", "remarks": "ignored by the facility",
}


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
    install(monkeypatch, handler)
    monkeypatch.setattr(settings, "sap_base_url", "https://sap-host.example:44300")
    monkeypatch.setattr(settings, "sap_username", "FS_TEST")
    monkeypatch.setattr(settings, "sap_password", SecretStr("not-a-real-secret"))


LOAN = "zfs_lmsw_sd_loan/0001/Sanctions"
FAC = "zfs_sd_trmfac/0001/Facility"
ROW = {
    "@odata.etag": "W/\"2026\"", "CompanyCode": "9990", "SanctionId": "S000000000001", "CustomerId": "0000100001",
    "ProductCategory": "LOAN", "StartDate": "2026-12-01", "EndDate": "2027-11-30", "LimitAmount": "5000000.00",
    "Currency": "INR", "Status": "001", "DealNumber": "",
}


def sap(seen, routes):
    """A SAP stand-in: each call is recorded under 'METHOD <path>', GETs on a service root give the token."""
    def handler(request):
        path = request.url.path
        key = f"{request.method} {path.split('/0001/')[-1].split('?')[0]}"
        if request.method == "GET" and path.endswith("/0001/"):
            return httpx.Response(200, headers=[("x-csrf-token", "TOKEN1"), ("set-cookie", "SAP_SESSIONID_X=abc; path=/; HttpOnly"),
                                                ("set-cookie", "sap-usercontext=sap-client=100; path=/")])
        seen.setdefault(key, []).append({
            "url": str(request.url), "headers": dict(request.headers),
            "body": json.loads(request.content) if request.content else None,
        })
        for needle, reply in routes.items():
            if key.startswith(needle) or needle in key:
                return reply(request) if callable(reply) else reply
        return httpx.Response(404)
    return handler


def test_it_needs_a_session(api):
    assert api.post("/api/sanctions", json=FORM).status_code == 401
    assert api.get("/api/sanctions").status_code == 401


ACT = "com.sap.gateway.srvd_a2x.zfs_lmsw_sd_loan.v0001."
CREATED = {"@odata.etag": 'W/"1"', "CompanyCode": "9990", "SanctionId": "S000000000001", "Status": "001"}


def test_the_maker_saves_and_submits_a_sanction_in_the_loan_service(api, monkeypatch):
    seen = {}
    use_sap(monkeypatch, sap(seen, {
        ".submit": httpx.Response(200, json={**CREATED, "Status": "002"}),
        "POST Sanctions": httpx.Response(201, json=CREATED),
    }))
    sign_in(api)

    response = api.post("/api/sanctions", json={**FORM, "isSecured": True, "interestType": "Fixed", "incremental": True})

    assert response.status_code == 201
    assert response.json() == {"sanctionId": "S000000000001", "companyCode": "9990", "messages": []}
    call = seen["POST Sanctions"][0]
    assert call["headers"]["x-csrf-token"] == "TOKEN1"
    assert "SAP_SESSIONID_X=abc" in call["headers"]["cookie"]
    assert LOAN in call["url"]
    body = call["body"]
    assert "Status" not in body  # read-only in SAP: the create makes it Draft
    assert body["CompanyCode"] == "9990" and body["CustomerId"] == "0000100001"
    assert body["LimitAmount"] == "5000000" and body["StartDate"] == "2026-12-01" and body["EndDate"] == "2027-11-30"
    assert body["PenalChargeRate"] == "2" and body["Remark"] == "ignored by the facility"
    assert body["IsSecured"] == "Y" and body["InterestType"] == "FX" and body["Incremental"] == "X"
    assert body["CreatedBy"] == "demo"
    assert "SanctionId" not in body and "DealNumber" not in body
    submit = seen[f"POST Sanctions(CompanyCode='9990',SanctionId='S000000000001')/{ACT}submit"][0]
    assert submit["body"] == {"ActorId": "demo", "Remark": ""} and submit["headers"]["if-match"] == 'W/"1"'
    assert "Facility" not in str(seen.keys())


def test_a_refused_submit_says_the_sanction_is_saved_as_a_draft(api, monkeypatch):
    err = {"error": {"code": "X", "message": "Sanction S000000000001 is not in a status that allows this."}}
    use_sap(monkeypatch, sap({}, {".submit": httpx.Response(400, json=err), "POST Sanctions": httpx.Response(201, json=CREATED)}))
    sign_in(api)

    response = api.post("/api/sanctions", json=FORM)

    assert response.status_code == 400
    assert "saved in SAP as a draft" in response.json()["message"]
    assert "not in a status that allows this" in response.json()["message"]


def test_sap_refusing_the_sanction_shows_its_own_words(api, monkeypatch):
    err = {"error": {"code": "X", "message": {"lang": "en", "value": "Customer is blocked."}}}
    use_sap(monkeypatch, sap({}, {"POST Sanctions": httpx.Response(400, json=err)}))
    sign_in(api)

    response = api.post("/api/sanctions", json=FORM)

    assert response.status_code == 400
    assert response.json()["message"] == "Customer is blocked."


def test_a_sanction_answer_without_an_id_is_an_error(api, monkeypatch):
    use_sap(monkeypatch, sap({}, {"POST Sanctions": httpx.Response(201, json={"CompanyCode": "9990"})}))
    sign_in(api)

    response = api.post("/api/sanctions", json=FORM)

    assert response.status_code == 502
    assert "before saving it again" in response.json()["message"]


def test_a_missing_token_stops_before_the_post(api, monkeypatch):
    calls = []

    def handler(request):
        calls.append(request.method)
        return httpx.Response(200)

    use_sap(monkeypatch, handler)
    sign_in(api)

    assert api.post("/api/sanctions", json=FORM).status_code == 502
    assert calls == ["GET"]


def test_bad_input_is_refused_before_sap(api, monkeypatch):
    calls = []
    use_sap(monkeypatch, lambda r: calls.append(r) or httpx.Response(200))
    sign_in(api)

    assert api.post("/api/sanctions", json={**FORM, "limitAmount": "0"}).status_code == 422
    assert api.post("/api/sanctions", json={**FORM, "startDate": "01-12-2026"}).status_code == 422
    assert api.post("/api/sanctions", json={**FORM, "companyCode": ""}).status_code == 422
    assert calls == []


def test_blank_optional_dates_are_accepted(api, monkeypatch):
    seen = {}
    use_sap(monkeypatch, sap(seen, {".submit": httpx.Response(200, json={}), "POST Sanctions": httpx.Response(201, json={"SanctionId": "S1"})}))
    sign_in(api)

    assert api.post("/api/sanctions", json={**FORM, "endDate": "", "issueStart": "", "issueEnd": ""}).status_code == 201
    assert "EndDate" not in seen["POST Sanctions"][0]["body"]


def test_the_list_reads_the_loan_service_and_maps_the_status(api, monkeypatch):
    seen = {}
    rows = {"value": [
        {**ROW, "Status": "002"},
        {**ROW, "SanctionId": "S2", "Status": "004", "DealNumber": "100228"},
        {**ROW, "SanctionId": "S3", "Status": "003", "Remark": "Fix the limit"},
    ]}
    use_sap(monkeypatch, sap(seen, {"GET Sanctions": httpx.Response(200, json=rows)}))
    sign_in(api)

    response = api.get("/api/sanctions", params={"status": "pending", "customerFrom": "0000100001"})

    assert response.status_code == 200
    submitted, approved, pushed = response.json()["sanctions"]
    assert submitted["status"] == "pending" and submitted["stage"] == "Submitted" and submitted["limitAmount"] == 5000000
    assert submitted["allowedActions"] == ["pushback", "approve"]
    assert approved["status"] == "approved" and approved["dealNumber"] == "100228" and approved["allowedActions"] == []
    assert pushed["stage"] == "Pushed back" and pushed["allowedActions"] == ["edit"] and pushed["remark"] == "Fix the limit"
    url = seen["GET Sanctions"][0]["url"]
    assert "Status%20eq%20'001'%20or%20Status%20eq%20'002'%20or%20Status%20eq%20'003'" in url
    assert "CustomerId%20ge%20'0000100001'" in url


APPROVE = {"sanctions": [{"sanctionId": "S000000000001", "companyCode": "9990"}]}
SUBMITTED = {**ROW, "Status": "002"}
KEY = "Sanctions(CompanyCode='9990',SanctionId='S000000000001')"


def test_a_status_without_leading_zeros_still_offers_its_buttons():
    from app.integrations.sap import loan
    assert loan.allowed_actions("2") == loan.allowed_actions("002") == ["pushback", "approve"]
    assert loan.allowed_actions("3") == ["edit"] and loan.allowed_actions("4") == []


def test_approve_needs_a_session(api):
    assert api.post("/api/sanctions/actions/approve", json=APPROVE).status_code == 401


def approve_routes(**over):
    routes = {
        ".approve": httpx.Response(200, json={**SUBMITTED, "Status": "004", "DealNumber": "100228"}),
        ".Settle": httpx.Response(200, json={"ActivityCategory": "20"}),
        "GET Sanctions(": httpx.Response(200, json=SUBMITTED),
    }
    routes.update(over)
    return routes


def test_approve_runs_sap_s_action_then_settles_the_facility(api, monkeypatch):
    seen = {}
    use_sap(monkeypatch, sap(seen, approve_routes()))
    sign_in(api)

    response = api.post("/api/sanctions/actions/approve", json=APPROVE)

    assert response.status_code == 200
    assert response.json() == {"results": [{
        "sanctionId": "S000000000001", "companyCode": "9990", "facilityNumber": "100228",
        "activityCategory": "20", "alreadySettled": False,
    }]}
    approve = seen[f"POST {KEY}/{ACT}approve"][0]
    assert approve["headers"]["if-match"] == 'W/"2026"' and approve["body"] == {"ActorId": "demo", "Remark": ""}
    settle = next(v for k, v in seen.items() if k.endswith(".Settle"))[0]
    assert "Facility(CompanyCode='9990',FinancialTransaction='100228')" in settle["url"]
    # SAP makes the facility and writes the row: the backend neither creates one nor patches the status.
    assert "POST Facility" not in seen and not any(k.startswith("PATCH") for k in seen)


def test_an_already_approved_sanction_makes_no_second_facility(api, monkeypatch):
    seen = {}
    row = {**ROW, "Status": "004", "DealNumber": "100228"}
    use_sap(monkeypatch, sap(seen, approve_routes(**{"GET Sanctions(": httpx.Response(200, json=row)})))
    sign_in(api)

    response = api.post("/api/sanctions/actions/approve", json=APPROVE)

    assert response.status_code == 200
    assert response.json()["results"][0]["alreadySettled"] is True
    assert response.json()["results"][0]["facilityNumber"] == "100228"
    assert not any(k.startswith("POST") for k in seen)


def test_sap_refusing_the_approval_shows_its_words(api, monkeypatch):
    seen = {}
    err = {"error": {"code": "X", "message": "The maker cannot approve their own sanction."}}
    use_sap(monkeypatch, sap(seen, approve_routes(**{".approve": httpx.Response(400, json=err)})))
    sign_in(api)

    response = api.post("/api/sanctions/actions/approve", json=APPROVE)

    assert response.status_code == 400
    assert response.json()["message"] == "The maker cannot approve their own sanction."
    assert not any(k.endswith(".Settle") for k in seen)


def test_an_approval_without_a_facility_is_an_error(api, monkeypatch):
    use_sap(monkeypatch, sap({}, approve_routes(**{".approve": httpx.Response(200, json=SUBMITTED)})))
    sign_in(api)

    response = api.post("/api/sanctions/actions/approve", json=APPROVE)

    assert response.status_code == 502
    assert "has no facility" in response.json()["message"]


def test_a_sanction_missing_in_sap_is_refused(api, monkeypatch):
    use_sap(monkeypatch, sap({}, approve_routes(**{"GET Sanctions(": httpx.Response(404)})))
    sign_in(api)

    assert api.post("/api/sanctions/actions/approve", json=APPROVE).status_code == 400


def test_approve_refuses_an_empty_list(api, monkeypatch):
    use_sap(monkeypatch, lambda r: httpx.Response(200))
    sign_in(api)

    assert api.post("/api/sanctions/actions/approve", json={"sanctions": []}).status_code == 422


PUSHED = {**ROW, "Status": "003", "Remark": "Fix the limit", "IsSecured": "Y", "InterestType": "FL", "PenalChargeRate": "18.0000000"}


def test_edit_loads_the_sanction_in_the_form_s_shape(api, monkeypatch):
    seen = {}
    use_sap(monkeypatch, sap(seen, {"GET Sanctions": httpx.Response(200, json={"value": [PUSHED]})}))
    sign_in(api)

    response = api.get("/api/sanctions/S000000000001")

    assert response.status_code == 200
    form = response.json()
    assert form["companyCode"] == "9990" and form["limitAmount"] == "5000000" and form["penalCharges"] == "18"
    assert form["isSecured"] is True and form["interestType"] == "floating" and form["remarks"] == "Fix the limit"
    assert "SanctionId%20eq%20'S000000000001'" in seen["GET Sanctions"][0]["url"]
    assert api.get("/api/sanctions/bad%20id").status_code == 422


def test_saving_an_edit_patches_then_submits_again(api, monkeypatch):
    seen = {}
    use_sap(monkeypatch, sap(seen, {
        ".submit": httpx.Response(200, json={**PUSHED, "Status": "002"}),
        "PATCH Sanctions(": httpx.Response(200, json={**PUSHED, "@odata.etag": 'W/"2027"'}),
        "GET Sanctions": httpx.Response(200, json={"value": [PUSHED]}),
    }))
    sign_in(api)

    response = api.put("/api/sanctions/S000000000001", json={**FORM, "limitAmount": "6000000", "endDate": ""})

    assert response.status_code == 200
    assert response.json()["stage"] == "Submitted" and response.json()["allowedActions"] == ["pushback", "approve"]
    patch = seen[f"PATCH {KEY}"][0]
    assert patch["headers"]["if-match"] == 'W/"2026"'
    body = patch["body"]
    assert body["LimitAmount"] == "6000000" and body["EndDate"] is None and body["GstNumber"] == ""
    assert not {"CompanyCode", "CustomerId", "ProductType", "CreatedBy", "Status"} & body.keys()
    assert seen[f"POST {KEY}/{ACT}submit"][0]["headers"]["if-match"] == 'W/"2027"'


def test_an_edit_on_a_changed_row_is_refused(api, monkeypatch):
    use_sap(monkeypatch, sap({}, {
        "PATCH Sanctions(": httpx.Response(412, json={"error": {"code": "X", "message": "Precondition failed"}}),
        "GET Sanctions": httpx.Response(200, json={"value": [PUSHED]}),
    }))
    sign_in(api)

    response = api.put("/api/sanctions/S000000000001", json=FORM)

    assert response.status_code == 400
    assert "changed by someone else" in response.json()["message"]


def test_push_back_runs_sap_s_action_with_the_reason(api, monkeypatch):
    seen = {}
    use_sap(monkeypatch, sap(seen, {
        ".pushBack": httpx.Response(200, json={**SUBMITTED, "Status": "003", "Remark": "Fix the limit"}),
        "GET Sanctions": httpx.Response(200, json={"value": [SUBMITTED]}),
    }))
    sign_in(api)

    response = api.post("/api/sanctions/S000000000001/actions/pushback", json={"remarks": "Fix the limit"})

    assert response.status_code == 200
    assert response.json()["stage"] == "Pushed back" and response.json()["allowedActions"] == ["edit"]
    call = seen[f"POST {KEY}/{ACT}pushBack"][0]
    assert call["body"] == {"ActorId": "demo", "Remark": "Fix the limit"}
    assert api.post("/api/sanctions/S000000000001/actions/pushback", json={"remarks": ""}).status_code == 422


def test_cookies_joined_by_a_newline_or_a_comma_are_all_sent_back():
    # SAP Bridge joins Set-Cookie values with a newline, an HTTP client with a comma. SAP needs every session cookie.
    bridge = "SAP_SESSIONID_X=abc; path=/; HttpOnly\nsap-usercontext=sap-client=100; path=/"
    http = "SAP_SESSIONID_X=abc; path=/; HttpOnly, sap-usercontext=sap-client=100; path=/; expires=Wed, 01 Jan 2031 00:00:00 GMT"
    assert sap_odata._cookie_header(bridge) == "SAP_SESSIONID_X=abc; sap-usercontext=sap-client=100"
    assert sap_odata._cookie_header(http) == "SAP_SESSIONID_X=abc; sap-usercontext=sap-client=100"
    assert sap_odata._cookie_header("") == ""
