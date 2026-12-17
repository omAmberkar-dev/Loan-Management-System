"""/api/drawdowns: the list, the maker's save and submit, and SAP's approve and pushBack actions (entity set Drawdowns)."""

import json

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.core.config import settings
from app.main import create_app
from sap_stub import install
from app.services import auth_service, captcha_service, drawdown_service, sanction_service

ROW = {
    "CompanyCode": "9990", "DrawdownId": "D000000000001", "SanctionId": "S000000000001", "DrawdownAmount": "250000.00",
    "Currency": "INR", "InterestRate": "8.5000", "StartDate": "2026-12-20", "EndDate": "2027-12-19", "Status": "001",
    "DealNumber": "",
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


def test_it_needs_a_session(api):
    assert api.get("/api/drawdowns").status_code == 401


def test_the_list_reads_the_loan_service_and_maps_the_rows(api, monkeypatch):
    seen = []

    def handler(request):
        seen.append(str(request.url))
        return httpx.Response(200, json={"value": [{**ROW, "Status": "002"}, {**ROW, "DrawdownId": "D2", "Status": "004", "DealNumber": "LN1"}]})

    use_sap(monkeypatch, handler)
    sign_in(api)

    response = api.get("/api/drawdowns", params={"status": "pending", "sanctionFrom": "S000000000001"})

    assert response.status_code == 200
    first, second = response.json()["drawdowns"]
    assert first["drawdownId"] == "D000000000001" and first["status"] == "pending" and first["amount"] == 250000
    assert first["rate"] == 8.5 and first["stage"] == "Submitted" and first["allowedActions"] == ["pushback", "approve"]
    assert second["status"] == "approved" and second["dealNumber"] == "LN1" and second["allowedActions"] == []
    assert "zfs_lmsw_sd_loan/0001/Drawdowns" in seen[0]
    assert "Status%20eq%20'001'%20or%20Status%20eq%20'002'" in seen[0] and "SanctionId%20ge%20'S000000000001'" in seen[0]


def test_sap_refusing_the_read_shows_its_words(api, monkeypatch):
    err = {"error": {"code": "X", "message": "Not allowed."}}
    use_sap(monkeypatch, lambda r: httpx.Response(403, json=err))
    sign_in(api)

    response = api.get("/api/drawdowns")

    assert response.status_code == 400
    assert response.json()["message"] == "Not allowed."


FORM = {
    "sanctionId": "S000000000001", "companyCode": "9990", "amount": "250000", "startDate": "2026-12-20", "endDate": "2027-12-19",
    "repaymentType": "02", "interestCategory": "1", "rate": "8.5", "calcMethod": "3", "monthEnd": True, "remarks": "first draw",
}
SANCTION = {
    "@odata.etag": "W/\"s\"", "CompanyCode": "9990", "SanctionId": "S000000000001", "CustomerId": "0000100001", "ProductType": "23A",
    "Currency": "INR", "Status": "004", "DealNumber": "100228",
}
DRAWDOWN = {**ROW, "@odata.etag": "W/\"d\"", "InterestCalculationMethod": "3"}


def sap(seen, routes):
    """A SAP stand-in: each call is recorded under 'METHOD <path>'; a GET on a service root gives the CSRF token."""
    def handler(request):
        path = request.url.path
        if request.method == "GET" and path.endswith("/0001/"):
            return httpx.Response(200, headers=[("x-csrf-token", "TOKEN1"), ("set-cookie", "SAP_SESSIONID_X=abc; path=/")])
        key = f"{request.method} {path.split('/0001/')[-1]}"
        seen.setdefault(key, []).append({
            "url": str(request.url), "headers": dict(request.headers), "body": json.loads(request.content) if request.content else None,
        })
        for needle, reply in sorted(routes.items(), key=lambda kv: -len(kv[0])):
            if needle in key:
                return reply
        return httpx.Response(404)
    return handler


def test_create_needs_a_session(api):
    assert api.post("/api/drawdowns", json=FORM).status_code == 401
    assert api.post("/api/drawdowns/actions/approve", json={"drawdowns": [{"drawdownId": "D1", "companyCode": "9990"}]}).status_code == 401


ACT = "com.sap.gateway.srvd_a2x.zfs_lmsw_sd_loan.v0001."
KEY = "Drawdowns(CompanyCode='9990',DrawdownId='D000000000001')"


def test_the_maker_saves_and_submits_a_drawdown(api, monkeypatch):
    seen = {}
    use_sap(monkeypatch, sap(seen, {
        "GET Sanctions(": httpx.Response(200, json=SANCTION),
        "POST Drawdowns": httpx.Response(201, json={"@odata.etag": 'W/"1"', "CompanyCode": "9990", "DrawdownId": "D000000000001"}),
        ACT + "submit": httpx.Response(200, json={**ROW, "Status": "002"}),
    }))
    sign_in(api)

    response = api.post("/api/drawdowns", json=FORM)

    assert response.status_code == 201
    assert response.json() == {"drawdownId": "D000000000001", "companyCode": "9990"}
    body = seen["POST Drawdowns"][0]["body"]
    assert "Status" not in body and body["SanctionId"] == "S000000000001" and body["DrawdownAmount"] == "250000"
    assert body["ProductType"] == "23A"  # the sanction's: SAP requires it on create
    assert body["InterestRate"] == "8.5" and body["InterestCategory"] == "1" and body["InterestCalculationMethod"] == "3"
    assert body["InterestFrequency"] == "01" and body["MonthEnd"] == "01" and body["PrincipalRepaymentType"] == "02"
    assert body["Currency"] == "INR" and body["CreatedBy"] == "demo" and body["Remark"] == "first draw"
    assert "DrawdownId" not in body and "DealNumber" not in body
    assert seen["POST Drawdowns"][0]["headers"]["x-csrf-token"] == "TOKEN1"
    submit = seen[f"POST {KEY}/{ACT}submit"][0]
    assert submit["body"] == {"ActorId": "demo", "Remark": ""} and submit["headers"]["if-match"] == 'W/"1"'


def test_a_sanction_that_is_not_approved_stops_the_save(api, monkeypatch):
    seen = {}
    use_sap(monkeypatch, sap(seen, {"GET Sanctions(": httpx.Response(200, json={**SANCTION, "Status": "002"})}))
    sign_in(api)

    response = api.post("/api/drawdowns", json=FORM)

    assert response.status_code == 400
    assert "not approved" in response.json()["message"]
    assert not any(k.startswith("POST") for k in seen)


def test_sap_refusing_the_drawdown_shows_its_words(api, monkeypatch):
    err = {"error": {"code": "X", "message": "Creating operations are disabled."}}
    use_sap(monkeypatch, sap({}, {"GET Sanctions(": httpx.Response(200, json=SANCTION), "POST Drawdowns": httpx.Response(400, json=err)}))
    sign_in(api)

    response = api.post("/api/drawdowns", json=FORM)

    assert response.status_code == 400
    assert response.json()["message"] == "Creating operations are disabled."


def test_bad_drawdown_input_is_refused_before_sap(api, monkeypatch):
    calls = []
    use_sap(monkeypatch, lambda r: calls.append(r) or httpx.Response(200))
    sign_in(api)

    assert api.post("/api/drawdowns", json={**FORM, "amount": "0"}).status_code == 422
    assert api.post("/api/drawdowns", json={**FORM, "rate": "0"}).status_code == 422
    assert api.post("/api/drawdowns", json={**FORM, "endDate": ""}).status_code == 422
    assert calls == []


APPROVE = {"drawdowns": [{"drawdownId": "D000000000001", "companyCode": "9990"}]}
SUBMITTED = {**DRAWDOWN, "Status": "002"}


def approve_routes(**over):
    routes = {
        "GET Drawdowns(": httpx.Response(200, json=SUBMITTED),
        ACT + "approve": httpx.Response(200, json={**SUBMITTED, "Status": "004", "DealNumber": "70000101"}),
        "zfs_sd_trmirate.v0001.Settle": httpx.Response(200, json={"ActivityCategory": "20"}),
    }
    routes.update(over)
    return routes


def test_approve_runs_sap_s_action_then_settles_the_loan(api, monkeypatch):
    seen = {}
    use_sap(monkeypatch, sap(seen, approve_routes()))
    sign_in(api)

    response = api.post("/api/drawdowns/actions/approve", json=APPROVE)

    assert response.status_code == 200
    assert response.json() == {"results": [{"drawdownId": "D000000000001", "companyCode": "9990", "loanNumber": "70000101", "alreadyApproved": False}]}
    approve = seen[f"POST {KEY}/{ACT}approve"][0]
    assert approve["headers"]["if-match"] == 'W/"d"' and approve["body"] == {"ActorId": "demo", "Remark": ""}
    settle = next(v for k, v in seen.items() if k.endswith(".Settle"))[0]
    assert "InterestRateInstrument(CompanyCode='9990',FinancialTransaction='70000101')" in settle["url"]
    # SAP makes the loan and writes the row: the backend neither creates one nor patches the status.
    assert "POST InterestRateInstrument" not in seen and not any(k.startswith("PATCH") for k in seen)


def test_an_already_approved_drawdown_makes_no_second_loan(api, monkeypatch):
    seen = {}
    use_sap(monkeypatch, sap(seen, approve_routes(**{"GET Drawdowns(": httpx.Response(200, json={**DRAWDOWN, "Status": "004", "DealNumber": "70000101"})})))
    sign_in(api)

    response = api.post("/api/drawdowns/actions/approve", json=APPROVE)

    assert response.status_code == 200
    assert response.json()["results"][0] == {"drawdownId": "D000000000001", "companyCode": "9990", "loanNumber": "70000101", "alreadyApproved": True}
    assert not any(k.startswith("POST") for k in seen)


def test_sap_refusing_the_approval_shows_its_words(api, monkeypatch):
    seen = {}
    err = {"error": {"code": "X", "message": "The drawdown exceeds the sanction's available limit."}}
    use_sap(monkeypatch, sap(seen, approve_routes(**{ACT + "approve": httpx.Response(400, json=err)})))
    sign_in(api)

    response = api.post("/api/drawdowns/actions/approve", json=APPROVE)

    assert response.status_code == 400
    assert response.json()["message"] == "The drawdown exceeds the sanction's available limit."
    assert not any(k.endswith(".Settle") for k in seen)


def test_a_failed_settle_names_the_loan(api, monkeypatch):
    err = {"error": {"code": "X", "message": "Loan is locked."}}
    use_sap(monkeypatch, sap({}, approve_routes(**{"zfs_sd_trmirate.v0001.Settle": httpx.Response(409, json=err)})))
    sign_in(api)

    response = api.post("/api/drawdowns/actions/approve", json=APPROVE)

    assert response.status_code == 502
    assert "Loan 70000101 was created and the drawdown approved" in response.json()["message"]


PUSHED = {**DRAWDOWN, "Status": "003", "Remark": "Lower the amount", "PrincipalRepaymentType": "02", "InterestCategory": "1", "MonthEnd": "01"}


def test_edit_loads_the_drawdown_in_the_form_s_shape(api, monkeypatch):
    use_sap(monkeypatch, sap({}, {"GET Drawdowns": httpx.Response(200, json={"value": [PUSHED]})}))
    sign_in(api)

    response = api.get("/api/drawdowns/D000000000001")

    assert response.status_code == 200
    form = response.json()
    assert form["amount"] == "250000" and form["rate"] == "8.5" and form["monthEnd"] is True and form["remarks"] == "Lower the amount"


def test_saving_a_drawdown_edit_patches_then_submits_again(api, monkeypatch):
    seen = {}
    use_sap(monkeypatch, sap(seen, {
        "GET Drawdowns": httpx.Response(200, json={"value": [PUSHED]}),
        "PATCH Drawdowns(": httpx.Response(200, json={**PUSHED, "@odata.etag": 'W/"e"'}),
        ACT + "submit": httpx.Response(200, json={**PUSHED, "Status": "002"}),
    }))
    sign_in(api)

    response = api.put("/api/drawdowns/D000000000001", json={**FORM, "amount": "200000"})

    assert response.status_code == 200 and response.json()["stage"] == "Submitted"
    body = seen[f"PATCH {KEY}"][0]["body"]
    assert body["DrawdownAmount"] == "200000"
    assert not {"CompanyCode", "SanctionId", "ProductType", "CreatedBy", "Currency", "Status"} & body.keys()
    assert seen[f"POST {KEY}/{ACT}submit"][0]["headers"]["if-match"] == 'W/"e"'


def test_push_back_runs_sap_s_action_on_a_drawdown(api, monkeypatch):
    seen = {}
    use_sap(monkeypatch, sap(seen, {
        "GET Drawdowns": httpx.Response(200, json={"value": [SUBMITTED]}),
        ACT + "pushBack": httpx.Response(200, json={**SUBMITTED, "Status": "003"}),
    }))
    sign_in(api)

    response = api.post("/api/drawdowns/D000000000001/actions/pushback", json={"remarks": "Lower the amount"})

    assert response.status_code == 200 and response.json()["allowedActions"] == ["edit"]
    assert seen[f"POST {KEY}/{ACT}pushBack"][0]["body"] == {"ActorId": "demo", "Remark": "Lower the amount"}
