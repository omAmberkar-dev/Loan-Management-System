import base64

from fastapi.testclient import TestClient

from app.main import create_app
from app.services import captcha_service


def test_captcha_returns_a_png_and_never_the_code():
    response = TestClient(create_app()).get("/api/auth/captcha")

    assert response.status_code == 200
    body = response.json()
    code = captcha_service._store[body["captcha_id"]][0]
    assert body["image"].startswith("data:image/png;base64,")
    assert base64.b64decode(body["image"].split(",", 1)[1]).startswith(b"\x89PNG")
    assert body["expires_in"] == 30
    assert code not in response.text


def test_code_is_five_mixed_case_characters_without_lookalikes():
    for _ in range(40):
        captcha_id = captcha_service.issue()["captcha_id"]
        code = captcha_service._store[captcha_id][0]
        assert len(code) == 5
        assert not set(code) & set("IlO01o")
    # Over many codes both cases appear, so a lower-cased answer would often be wrong.
    joined = "".join(captcha_service._store[k][0] for k in list(captcha_service._store)[-40:])
    assert any(c.isupper() for c in joined) and any(c.islower() for c in joined)


def test_code_works_once_only():
    captcha_id = captcha_service.issue()["captcha_id"]
    code = captcha_service._store[captcha_id][0]

    assert captcha_service.verify(captcha_id, code) is True
    assert captcha_service.verify(captcha_id, code) is False


def test_wrong_attempt_uses_the_code_up():
    captcha_id = captcha_service.issue()["captcha_id"]
    code = captcha_service._store[captcha_id][0]

    assert captcha_service.verify(captcha_id, "nope!") is False
    assert captcha_service.verify(captcha_id, code) is False


def test_expired_code_is_refused(monkeypatch):
    captcha_id = captcha_service.issue()["captcha_id"]
    code = captcha_service._store[captcha_id][0]
    later = captcha_service.time.monotonic() + captcha_service.CODE_TTL_S + captcha_service.GRACE_S + 1
    monkeypatch.setattr(captcha_service.time, "monotonic", lambda: later)

    assert captcha_service.verify(captcha_id, code) is False


def test_unknown_id_is_refused():
    assert captcha_service.verify("not-an-id", "abcde") is False


def test_pending_codes_are_capped(monkeypatch):
    monkeypatch.setattr(captcha_service, "MAX_PENDING", 5)
    for _ in range(12):
        captcha_service.issue()

    assert len(captcha_service._store) <= 6
