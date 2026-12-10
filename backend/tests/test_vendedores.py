import pytest
from fastapi.testclient import TestClient

VENDEDOR = {"cedula": "VEND-001", "nombres": "Ana", "apellidos": "Ejemplo"}


@pytest.fixture
def client(tmp_path):
    from app.main import create_app

    with TestClient(create_app(tmp_path / "mvc.db")) as connection:
        yield connection


def test_crud_and_search(client):
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.get("/api/vendedores").json() == []
    created = client.post("/api/vendedores", json=VENDEDOR)
    assert created.status_code == 201
    record = created.json()
    assert record == {"id": 1, **VENDEDOR}
    assert client.get("/api/vendedores/1").json() == record
    for term in ["ana", "EJEMPLO", "VEND-001"]:
        result = client.get("/api/vendedores", params={"q": term})
        assert result.status_code == 200
        assert result.json() == [record]
    assert client.get("/api/vendedores?q=missing").json() == []
    updated = client.put("/api/vendedores/1", json={**VENDEDOR, "nombres": "Beatriz"})
    assert updated.status_code == 200
    assert updated.json() == {**record, "nombres": "Beatriz"}
    assert client.get("/api/vendedores?q=Beatriz").json() == [updated.json()]
    deleted = client.delete("/api/vendedores/1")
    assert deleted.status_code == 204
    assert deleted.content == b""
    assert client.get("/api/vendedores").json() == []


def test_entities_stay_isolated(client):
    cliente = {"cedula": "CLI-001", "nombres": "Cliente", "apellidos": "Uno"}
    assert client.post("/api/clientes", json=cliente).status_code == 201
    assert client.post("/api/vendedores", json=VENDEDOR).status_code == 201
    assert [row["cedula"] for row in client.get("/api/vendedores").json()] == [
        "VEND-001"
    ]
    assert [row["cedula"] for row in client.get("/api/clientes").json()] == ["CLI-001"]
    assert client.delete("/api/clientes/1").status_code == 204
    assert [row["cedula"] for row in client.get("/api/vendedores").json()] == [
        "VEND-001"
    ]


@pytest.mark.parametrize("method", ["get", "put", "delete"])
def test_missing_vendedor(client, method):
    kwargs = {"json": VENDEDOR} if method == "put" else {}
    response = getattr(client, method)("/api/vendedores/999", **kwargs)
    assert response.status_code == 404
    assert response.json() == {"detail": "Vendedor no encontrado"}
    assert client.get("/api/vendedores").json() == []


@pytest.mark.parametrize(
    "field,value",
    [
        ("cedula", ""),
        ("cedula", " " * 3),
        ("cedula", "x" * 21),
        ("nombres", ""),
        ("nombres", "  "),
        ("nombres", "x" * 101),
        ("apellidos", ""),
        ("apellidos", " "),
        ("apellidos", "x" * 101),
    ],
)
def test_invalid_create_and_update_leave_data_unchanged(client, field, value):
    saved = client.post("/api/vendedores", json=VENDEDOR).json()
    for method, path in [("post", "/api/vendedores"), ("put", "/api/vendedores/1")]:
        response = getattr(client, method)(path, json={**VENDEDOR, field: value})
        assert response.status_code == 422
        assert isinstance(response.json()["detail"], list)
        assert client.get("/api/vendedores").json() == [saved]


def test_trimming_boundaries_and_leading_zero(client):
    response = client.post(
        "/api/vendedores",
        json={
            "cedula": "  001234  ",
            "nombres": "  Ana  ",
            "apellidos": " Ejemplo ",
        },
    )
    assert response.status_code == 201
    assert response.json() == {
        "id": 1,
        "cedula": "001234",
        "nombres": "Ana",
        "apellidos": "Ejemplo",
    }
    boundaries = {"cedula": "x" * 20, "nombres": "x" * 100, "apellidos": "x" * 100}
    response = client.post("/api/vendedores", json=boundaries)
    assert response.status_code == 201
    assert response.json() == {"id": 2, **boundaries}


def test_duplicate_create_and_update_leave_data_unchanged(client):
    first = client.post("/api/vendedores", json=VENDEDOR).json()
    second = client.post(
        "/api/vendedores", json={**VENDEDOR, "cedula": "VEND-002"}
    ).json()
    for method, path in [("post", "/api/vendedores"), ("put", "/api/vendedores/2")]:
        response = getattr(client, method)(path, json=VENDEDOR)
        assert response.status_code == 409
        assert response.json() == {"detail": "La cédula ya está registrada"}
        assert client.get("/api/vendedores").json() == [first, second]


def test_data_persists_across_app_restarts(tmp_path):
    from app.main import create_app

    path = tmp_path / "persistent" / "mvc.db"
    with TestClient(create_app(path)) as first:
        saved = first.post("/api/vendedores", json=VENDEDOR).json()
    with TestClient(create_app(path)) as second:
        assert second.get("/api/vendedores").json() == [saved]
