from fastapi.testclient import TestClient

from app.main import create_app


def login(body):
    return TestClient(create_app()).post("/api/auth/login", json=body)


def test_default_user_can_sign_in():
    response = login({"username": "admin", "password": "Admin@123"})

    assert response.status_code == 200
    user = response.json()["user"]
    assert user["username"] == "admin"
    assert "password" not in response.text


def test_wrong_password_is_refused_with_401():
    response = login({"username": "admin", "password": "wrong"})

    assert response.status_code == 401
    assert response.json()["message"].startswith("Wrong user id or password")


def test_unknown_user_gets_the_same_message():
    response = login({"username": "nobody", "password": "Admin@123"})

    assert response.status_code == 401
    assert response.json()["message"].startswith("Wrong user id or password")


def test_empty_fields_are_a_validation_error():
    response = login({"username": "", "password": ""})

    assert response.status_code == 422
    assert response.json()["message"] == "Validation failed"
