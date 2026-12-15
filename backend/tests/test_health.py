from fastapi.testclient import TestClient

from app.main import create_app


def test_health_returns_ok():
    client = TestClient(create_app())

    response = client.get("/api/health")

    assert response.status_code == 200
    body = response.json()
    assert body["service"] == "lms-backend"
    assert body["status"] == "ok"
    assert body["uptime_seconds"] >= 0


def test_unknown_route_returns_json_404():
    client = TestClient(create_app())

    response = client.get("/api/does-not-exist")

    assert response.status_code == 404
    assert "message" in response.json()
