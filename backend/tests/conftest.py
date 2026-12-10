"""Every test runs against a real MariaDB; `docker compose up -d db` provides it."""

import os
from contextlib import closing

import pymysql.err
import pytest
from fastapi.testclient import TestClient

from app import db

DEFAULT_DATABASE_URL = "mariadb://mvc:mvc@127.0.0.1:3307/mvc"


def _require_reachable(database_url: str) -> None:
    try:
        with closing(db.connect(database_url)):
            pass
    except pymysql.err.OperationalError as error:
        pytest.exit(
            f"MariaDB is not reachable at {database_url}: {error}\n"
            "Start it with: docker compose up -d db",
            returncode=1,
        )


def _empty_tables(database_url: str) -> None:
    from app.models.clientes import ClienteModel
    from app.models.vendedores import VendedorModel

    ClienteModel(database_url).initialize()
    VendedorModel(database_url).initialize()
    with closing(db.connect(database_url)) as connection:
        with connection.cursor() as cursor:
            # TRUNCATE resets AUTO_INCREMENT, so ids start at 1 for every test.
            cursor.execute("TRUNCATE TABLE clientes")
            cursor.execute("TRUNCATE TABLE vendedores")
        connection.commit()


@pytest.fixture
def database_url() -> str:
    database_url = os.environ.get("TEST_DATABASE_URL", DEFAULT_DATABASE_URL)
    _require_reachable(database_url)
    return database_url


@pytest.fixture
def clean_database(database_url: str) -> str:
    _empty_tables(database_url)
    return database_url


@pytest.fixture
def client(database_url: str, clean_database: str):
    from app.main import create_app

    with TestClient(create_app(database_url)) as connection:
        yield connection
