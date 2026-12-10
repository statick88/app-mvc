"""One place that knows how to reach MariaDB; the models stay pure SQL."""

from urllib.parse import unquote, urlparse

import pymysql.cursors
from pymysql.constants import CLIENT
from pymysql.connections import Connection

SCHEMES = {"mariadb", "mysql"}


def connect(database_url: str) -> Connection:
    parsed = urlparse(database_url)
    if parsed.scheme not in SCHEMES:
        raise ValueError(
            f"database_url must start with mariadb:// or mysql://, got {parsed.scheme!r}"
        )
    database = unquote(parsed.path.lstrip("/"))
    if not parsed.hostname or not database:
        raise ValueError(
            "database_url must look like mariadb://user:pass@host:3306/dbname"
        )
    return pymysql.connect(
        host=parsed.hostname,
        port=parsed.port or 3306,
        user=unquote(parsed.username or ""),
        password=unquote(parsed.password or ""),
        database=database,
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor,
        # MySQL reports rows *changed* by an UPDATE, SQLite reports rows *matched*.
        # FOUND_ROWS keeps "does this row exist" answers identical to SQLite.
        client_flag=CLIENT.FOUND_ROWS,
    )
