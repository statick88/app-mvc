"""The model owns persistence; HTTP and UI concerns stay outside this module."""

import sqlite3
from contextlib import closing
from pathlib import Path


class ClienteModel:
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
                CREATE TABLE IF NOT EXISTS clientes (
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
                """SELECT id, cedula, nombres, apellidos FROM clientes
                   WHERE instr(lower(cedula || ' ' || nombres || ' ' || apellidos),
                               lower(?)) > 0 ORDER BY id""",
                (query.strip(),),
            ).fetchall()
            return [dict(row) for row in rows]

    def get(self, client_id: int):
        with closing(self.connect()) as connection:
            row = connection.execute(
                "SELECT id, cedula, nombres, apellidos FROM clientes WHERE id = ?",
                (client_id,),
            ).fetchone()
            return dict(row) if row else None

    def create(self, values: dict):
        with closing(self.connect()) as connection, connection:
            cursor = connection.execute(
                "INSERT INTO clientes (cedula, nombres, apellidos) VALUES (?, ?, ?)",
                (values["cedula"], values["nombres"], values["apellidos"]),
            )
            return {"id": cursor.lastrowid, **values}

    def update(self, client_id: int, values: dict):
        with closing(self.connect()) as connection, connection:
            cursor = connection.execute(
                "UPDATE clientes SET cedula = ?, nombres = ?, apellidos = ? WHERE id = ?",
                (values["cedula"], values["nombres"], values["apellidos"], client_id),
            )
            return {"id": client_id, **values} if cursor.rowcount else None

    def delete(self, client_id: int):
        with closing(self.connect()) as connection, connection:
            cursor = connection.execute("DELETE FROM clientes WHERE id = ?", (client_id,))
            return cursor.rowcount > 0
