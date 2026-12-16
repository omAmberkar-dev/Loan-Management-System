"""FS TPI verification. The TPI call is replaced by a fake, so no network and only made-up numbers are used."""

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.integrations.tpi import client as tpi
from app.main import create_app
from app.services import auth_service, captcha_service, verification_service as vs

GSTIN = "27ABCDE1234F1Z5"
PAN = "ABCDE1234F"
UDYAM = "UDYAM-MH-12-1234567"


@pytest.fixture()
def api(monkeypatch):
    auth_service._failures.clear()
    monkeypatch.setattr(tpi, "available", lambda: ["PAN", "GSTIN", "AADHAAR", "UDYAM", "BANK"])
    monkeypatch.setattr(vs.client, "available", lambda: ["PAN", "GSTIN", "AADHAAR", "UDYAM", "BANK"])
    return TestClient(create_app())


def sign_in(api, user="demo", password="demo"):
    body = api.get("/api/auth/captcha").json()
    code = captcha_service._store[body["captcha_id"]][0]
    payload = {"username": user, "password": password, "captcha_id": body["captcha_id"], "captcha": code}
    assert api.post("/api/auth/login", json=payload).status_code == 200


def fake(monkeypatch, status, body):
    seen = []
    monkeypatch.setattr(vs.client, "call", lambda check, payload: (seen.append((check, payload)), (status, body))[1])
    return seen


def test_verify_needs_a_session(api):
    assert api.post("/api/verification", json={"type": "GSTIN", "value": GSTIN}).status_code == 401


def test_a_user_without_maker_rights_cannot_verify(api, monkeypatch):
    monkeypatch.setitem(auth_service.ROLE_GRANTS, "ADMIN", auth_service.ROLE_GRANTS["CHECKER"])  # the demo user, as a checker
    sign_in(api)
    assert api.post("/api/verification", json={"type": "GSTIN", "value": GSTIN}).status_code == 403


def test_bad_format_is_refused_before_any_call(api, monkeypatch):
    sign_in(api)
    seen = fake(monkeypatch, 200, {})
    res = api.post("/api/verification", json={"type": "PAN", "value": "ABC"})
    assert res.status_code == 400 and "valid PAN" in res.json()["message"]
    assert seen == []


def test_gstin_verified_fills_name_and_pan(api, monkeypatch):
    sign_in(api)
    seen = fake(monkeypatch, 200, {"verified": True, "data": {"name": "Test Foods Pvt Ltd", "pan_number": PAN, "state": "Maharashtra"}})
    res = api.post("/api/verification", json={"type": "gstin", "value": f" {GSTIN.lower()} "}).json()
    assert seen == [("GSTIN", {"gstin": GSTIN}), ("PAN", {"pan": PAN})]  # then the PAN inside the GSTIN is checked on its own
    assert res["verified"] and res["fill"]["name"] == "Test Foods Pvt Ltd" and res["fill"]["pan"] == PAN


def test_gstin_pan_is_read_from_the_number_when_the_service_gives_none(api, monkeypatch):
    sign_in(api)
    fake(monkeypatch, 200, {"verified": True, "data": {"name": "Test Foods"}})
    assert api.post("/api/verification", json={"type": "GSTIN", "value": GSTIN}).json()["fill"]["pan"] == PAN


def test_pan_name_and_aadhaar_address_come_back_masked_only(api, monkeypatch):
    sign_in(api)
    fake(monkeypatch, 200, {"verified": True, "data": {"name": "Omkar Test Sharma"}})
    res = api.post("/api/verification", json={"type": "PAN", "value": PAN}).json()
    assert res["hidden"] == ["name"] and res["masked"]["name"] == "O**** T*** S*****"
    assert "Omkar" not in str(res)
    fake(monkeypatch, 200, {"verified": True, "data": {"address": "12 Test Street"}})
    res = api.post("/api/verification", json={"type": "AADHAAR", "value": "2345 6789 0123"}).json()
    assert "Test Street" not in str(res) and res["hidden"] == ["address"]


def test_not_found_is_a_plain_no(api, monkeypatch):
    sign_in(api)
    fake(monkeypatch, 200, {"verified": False, "message": "No active record found for this GSTIN"})
    res = api.post("/api/verification", json={"type": "GSTIN", "value": GSTIN}).json()
    assert res["verified"] is False and "No active record" in res["message"]


@pytest.mark.parametrize("answer", [None, (503, {"x": 1}), (200, {"nope": True})])
def test_service_down_or_unusable_fails_closed_with_502(api, monkeypatch, answer):
    sign_in(api)
    monkeypatch.setattr(vs.client, "call", lambda check, payload: answer)
    assert api.post("/api/verification", json={"type": "GSTIN", "value": GSTIN}).status_code == 502


def test_check_not_set_up_is_a_502_naming_it(api, monkeypatch):
    sign_in(api)
    monkeypatch.setattr(vs.client, "available", lambda: [])
    res = api.post("/api/verification", json={"type": "GSTIN", "value": GSTIN})
    assert res.status_code == 502 and "not set up" in res.json()["message"]


def test_services_lists_what_is_set_up(api):
    sign_in(api)
    assert api.get("/api/verification/services").json() == {"services": ["PAN", "GSTIN", "AADHAAR", "UDYAM", "BANK"]}


RECORD = {"account_number": "123456789012", "account_status": "ACTIVE", "account_holder_name": "M/S Test Foods Pvt Ltd", "ifsc": "HDFC0001234", "holder_pan": PAN}
CONTEXT = {"ifsc": "hdfc0001234", "accountHolderName": "Test Foods Private Limited", "pan": PAN}


def bank(api, monkeypatch, record=None, context=CONTEXT):
    fake(monkeypatch, 200, {"verified": True, "found": True, "records": [{**RECORD, **(record or {})}]})
    return api.post("/api/verification", json={"type": "BANK", "value": "1234 5678 9012", "context": context}).json()


def test_bank_verified_returns_no_record_details(api, monkeypatch):
    sign_in(api)
    res = bank(api, monkeypatch)
    assert res["verified"] is True
    assert set(res) == {"type", "number", "verified", "message"}


@pytest.mark.parametrize(
    "record,context,expected",
    [
        ({"account_status": "CLOSED"}, CONTEXT, "not active"),
        ({"ifsc": "ICIC0009999"}, CONTEXT, "IFSC"),
        ({"account_holder_name": "Someone Else Traders"}, CONTEXT, "holder name"),
        ({"holder_pan": "ZZZZZ9999Z"}, CONTEXT, "PAN"),
        ({}, {"ifsc": "", "accountHolderName": ""}, "Enter the IFSC"),
    ],
)
def test_bank_mismatches_say_that_but_not_what_the_record_holds(api, monkeypatch, record, context, expected):
    sign_in(api)
    res = bank(api, monkeypatch, record, context)
    assert res["verified"] is False and expected in res["message"]
    assert "ICIC" not in res["message"] and "Someone" not in res["message"]


def test_udyam_pan_must_match_when_both_given(api, monkeypatch):
    sign_in(api)
    rec = {"udyam_number": UDYAM, "registration_status": "ACTIVE", "pan": PAN}
    fake(monkeypatch, 200, {"verified": True, "found": True, "records": [rec]})
    assert api.post("/api/verification", json={"type": "UDYAM", "value": UDYAM, "context": {"pan": PAN}}).json()["verified"] is True
    assert "does not match" in api.post("/api/verification", json={"type": "UDYAM", "value": UDYAM, "context": {"pan": "ZZZZZ9999Z"}}).json()["message"]


def test_names_agree_rules():
    assert vs.names_agree("M/S Test Foods Pvt Ltd", "Test Foods Private Limited")
    assert not vs.names_agree("Test Foods Pvt Ltd", "Other Traders Pvt Ltd")
    assert not vs.names_agree("", "Test")


def by_check(monkeypatch, answers):
    """A fake TPI that answers each check with its own body (check -> (status, body))."""
    monkeypatch.setattr(vs.client, "call", lambda check, payload: answers[check])


def test_gstin_uses_trade_name_and_reports_the_pan_check_separately(api, monkeypatch):
    sign_in(api)
    gst = {"verified": True, "data": {"trade_name": "Test Foods", "name": "Test Foods Pvt Ltd", "address": "12 Test Street", "state": "Maharashtra", "pincode": "400001", "pan_number": "ZZZZZ9999Z"}}
    by_check(monkeypatch, {"GSTIN": (200, gst), "PAN": (200, {"verified": True, "data": {"name": "Test Foods"}})})
    res = api.post("/api/verification", json={"type": "GSTIN", "value": GSTIN}).json()
    assert res["fill"] == {"name": "Test Foods", "address": "12 Test Street", "state": "Maharashtra", "pincode": "400001", "pan": PAN, "gstin": GSTIN}
    assert res["panVerified"] is True and res["panMessage"] == ""


def test_pan_that_is_not_on_the_records_does_not_fail_the_gstin(api, monkeypatch):
    sign_in(api)
    by_check(monkeypatch, {"GSTIN": (200, {"verified": True, "data": {"name": "Test Foods"}}), "PAN": (200, {"verified": False})})
    res = api.post("/api/verification", json={"type": "GSTIN", "value": GSTIN}).json()
    assert res["verified"] is True and res["panVerified"] is False and "not found" in res["panMessage"]


def test_pan_name_that_disagrees_with_the_gstin_is_reported(api, monkeypatch):
    sign_in(api)
    by_check(monkeypatch, {"GSTIN": (200, {"verified": True, "data": {"name": "Test Foods"}}), "PAN": (200, {"verified": True, "data": {"name": "Other Name"}})})
    res = api.post("/api/verification", json={"type": "GSTIN", "value": GSTIN}).json()
    assert res["verified"] is True and res["panVerified"] is False and "does not match" in res["panMessage"]


def test_aadhaar_date_of_birth_must_match_the_record(api, monkeypatch):
    sign_in(api)
    fake(monkeypatch, 200, {"verified": True, "data": {"birth_date": "15-03-1990"}})
    body = {"type": "AADHAAR", "value": "2345 6789 0123"}
    assert api.post("/api/verification", json={**body, "context": {"dateOfBirth": "1990-03-15"}}).json()["verified"] is True
    res = api.post("/api/verification", json={**body, "context": {"dateOfBirth": "1991-01-01"}}).json()
    assert res["verified"] is False and "date of birth" in res["message"]
    assert "1990" not in str(api.post("/api/verification", json=body).json())  # the record's birth date never goes to the browser


def test_bank_lookup_fills_details_only_for_the_customers_own_pan(api, monkeypatch):
    sign_in(api)
    fake(monkeypatch, 200, {"verified": True, "found": True, "records": [{**RECORD, "bank_name": "Test Bank", "branch_name": "Fort"}]})
    body = {"type": "BANK", "value": "123456789012"}
    own = api.post("/api/verification", json={**body, "context": {"lookup": "1", "pan": PAN}}).json()
    assert own["verified"] and own["fill"] == {"ifsc": "HDFC0001234", "accountHolderName": "M/S Test Foods Pvt Ltd", "bankName": "Test Bank", "branchName": "Fort"}
    other = api.post("/api/verification", json={**body, "context": {"lookup": "1", "pan": "ZZZZZ9999Z"}}).json()
    assert other["verified"] is False and "fill" not in other and "HDFC" not in str(other)


def test_urls_are_read_from_the_json_file_on_every_call(api, monkeypatch, tmp_path):
    monkeypatch.undo()
    f = tmp_path / "verification-services.json"
    monkeypatch.setattr(settings, "verification_services_file", str(f))
    for name in ("tpi_pan_url", "tpi_gstin_url", "tpi_aadhaar_url", "tpi_udyam_url", "tpi_bank_url"):
        monkeypatch.setattr(settings, name, "")
    assert tpi.available() == []
    f.write_text('{"pan": "https://tpi.example/pan", "GSTIN": "https://tpi.example/gstin", "BANK": "not a url"}', encoding="utf-8")
    assert tpi.available() == ["PAN", "GSTIN"]
