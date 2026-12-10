"""The model owns persistence; HTTP and UI concerns stay outside this module."""

import sqlite3
from contextlib import closing
from pathlib import Path


class VendedorModel:
    def __init__(self, database_path: str | Path):
        self.database_path = Path(database_path)

    def connect(self):
        connection = sqlite3.connect(self.database_path)
        connection.row_factory = sqlite3.Row
        return connection

    def initialize(self):
        self.database_path.parent.mkdir(parents=True, exist_ok=True)
        with closing(self.connect()) as connection, connection:
            connection.execute("""
                CREATE TABLE IF NOT EXISTS vendedores (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    cedula TEXT NOT NULL UNIQUE,
                    nombres TEXT NOT NULL,
                    apellidos TEXT NOT NULL
                )
            """)

    def list(self, query: str = ""):
        # instr treats user input literally instead of SQL LIKE wildcards.
        with closing(self.connect()) as connection:
            rows = connection.execute(
                """SELECT id, cedula, nombres, apellidos FROM vendedores
                   WHERE instr(lower(cedula || ' ' || nombres || ' ' || apellidos),
                               lower(?)) > 0 ORDER BY id""",
                (query.strip(),),
            ).fetchall()
            return [dict(row) for row in rows]

    def get(self, vendedor_id: int):
        with closing(self.connect()) as connection:
            row = connection.execute(
                "SELECT id, cedula, nombres, apellidos FROM vendedores WHERE id = ?",
                (vendedor_id,),
            ).fetchone()
            return dict(row) if row else None

    def create(self, values: dict):
        with closing(self.connect()) as connection, connection:
            cursor = connection.execute(
                "INSERT INTO vendedores (cedula, nombres, apellidos) VALUES (?, ?, ?)",
                (values["cedula"], values["nombres"], values["apellidos"]),
            )
            return {"id": cursor.lastrowid, **values}

    def update(self, vendedor_id: int, values: dict):
        with closing(self.connect()) as connection, connection:
            cursor = connection.execute(
                "UPDATE vendedores SET cedula = ?, nombres = ?, apellidos = ? WHERE id = ?",
                (values["cedula"], values["nombres"], values["apellidos"], vendedor_id),
            )
            return {"id": vendedor_id, **values} if cursor.rowcount else None

    def delete(self, vendedor_id: int):
        with closing(self.connect()) as connection, connection:
            cursor = connection.execute(
                "DELETE FROM vendedores WHERE id = ?", (vendedor_id,)
            )
            return cursor.rowcount > 0
