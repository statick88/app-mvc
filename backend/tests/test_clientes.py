import pytest
from fastapi.testclient import TestClient

CLIENT = {"cedula": "DEMO-001", "nombres": "Ana", "apellidos": "Ejemplo"}


@pytest.fixture
def client(tmp_path):
    from app.main import create_app

    with TestClient(create_app(tmp_path / "clientes.db")) as connection:
        yield connection


def test_crud_and_search(client):
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.get("/api/clientes").json() == []
    created = client.post("/api/clientes", json=CLIENT)
    assert created.status_code == 201
    record = created.json()
    assert record == {"id": 1, **CLIENT}
    assert client.get("/api/clientes/1").json() == record
    for term in ["ana", "EJEMPLO", "DEMO-001"]:
        result = client.get("/api/clientes", params={"q": term})
        assert result.status_code == 200
        assert result.json() == [record]
    assert client.get("/api/clientes?q=missing").json() == []
    updated = client.put("/api/clientes/1", json={**CLIENT, "nombres": "Beatriz"})
    assert updated.status_code == 200
    assert updated.json() == {**record, "nombres": "Beatriz"}
    assert client.get("/api/clientes?q=Beatriz").json() == [updated.json()]
    deleted = client.delete("/api/clientes/1")
    assert deleted.status_code == 204
    assert deleted.content == b""
    assert client.get("/api/clientes").json() == []


@pytest.mark.parametrize("method", ["get", "put", "delete"])
def test_missing_client(client, method):
    kwargs = {"json": CLIENT} if method == "put" else {}
    response = getattr(client, method)("/api/clientes/999", **kwargs)
    assert response.status_code == 404
    assert response.json() == {"detail": "Cliente no encontrado"}
    assert client.get("/api/clientes").json() == []


@pytest.mark.parametrize("field,value", [
    ("cedula", ""), ("cedula", " " * 3), ("cedula", "x" * 21),
    ("nombres", ""), ("nombres", "  "), ("nombres", "x" * 101),
    ("apellidos", ""), ("apellidos", " "), ("apellidos", "x" * 101),
])
def test_invalid_create_and_update_leave_data_unchanged(client, field, value):
    saved = client.post("/api/clientes", json=CLIENT).json()
    for method, path in [("post", "/api/clientes"), ("put", "/api/clientes/1")]:
        response = getattr(client, method)(path, json={**CLIENT, field: value})
        assert response.status_code == 422
        assert isinstance(response.json()["detail"], list)
        assert client.get("/api/clientes").json() == [saved]


def test_trimming_boundaries_and_leading_zero(client):
    response = client.post("/api/clientes", json={
        "cedula": "  001234  ", "nombres": "  Ana  ", "apellidos": " Ejemplo ",
    })
    assert response.status_code == 201
    assert response.json() == {
        "id": 1, "cedula": "001234", "nombres": "Ana", "apellidos": "Ejemplo",
    }
    boundaries = {"cedula": "x" * 20, "nombres": "x" * 100, "apellidos": "x" * 100}
    response = client.post("/api/clientes", json=boundaries)
    assert response.status_code == 201
    assert response.json() == {"id": 2, **boundaries}


def test_duplicate_create_and_update_leave_data_unchanged(client):
    first = client.post("/api/clientes", json=CLIENT).json()
    second = client.post("/api/clientes", json={**CLIENT, "cedula": "DEMO-002"}).json()
    for method, path in [("post", "/api/clientes"), ("put", "/api/clientes/2")]:
        response = getattr(client, method)(path, json=CLIENT)
        assert response.status_code == 409
        assert response.json() == {"detail": "La cédula ya está registrada"}
        assert client.get("/api/clientes").json() == [first, second]


def test_data_persists_across_app_restarts(tmp_path):
    from app.main import create_app

    path = tmp_path / "persistent" / "clientes.db"
    with TestClient(create_app(path)) as first:
        saved = first.post("/api/clientes", json=CLIENT).json()
    with TestClient(create_app(path)) as second:
        assert second.get("/api/clientes").json() == [saved]
