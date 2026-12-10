"""One place that knows how to reach PostgreSQL; the models stay pure SQL."""

from urllib.parse import unquote, urlparse

import psycopg
from psycopg import rows

SCHEMES = {"postgres", "postgresql"}


def connect(database_url: str) -> psycopg.Connection:
    parsed = urlparse(database_url)
    if parsed.scheme not in SCHEMES:
        raise ValueError(
            f"database_url must start with postgres:// or postgresql://, got {parsed.scheme!r}"
        )
    database = unquote(parsed.path.lstrip("/"))
    if not parsed.hostname or not database:
        raise ValueError(
            "database_url must look like postgres://user:pass@host:5432/dbname"
        )
    return psycopg.connect(database_url, row_factory=rows.dict_row)
