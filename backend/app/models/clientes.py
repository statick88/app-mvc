"""The model owns persistence; HTTP and UI concerns stay outside this module."""

from contextlib import closing

from app import db


class ClienteModel:
    def __init__(self, database_url: str):
        self.database_url = database_url

    def connect(self):
        return db.connect(self.database_url)

    def initialize(self):
        with closing(self.connect()) as connection:
            with connection.cursor() as cursor:
                cursor.execute("""
                    CREATE TABLE IF NOT EXISTS clientes (
                        id SERIAL PRIMARY KEY,
                        cedula VARCHAR(255) NOT NULL UNIQUE,
                        nombres VARCHAR(255) NOT NULL,
                        apellidos VARCHAR(255) NOT NULL
                    )
                """)
            connection.commit()

    def list(self, query: str = ""):
        # strpos treats user input literally instead of LIKE wildcards.
        with closing(self.connect()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """SELECT id, cedula, nombres, apellidos FROM clientes
                       WHERE strpos(lower(concat(cedula, ' ', nombres, ' ', apellidos)),
                                    lower(%s)) > 0 ORDER BY id""",
                    (query.strip(),),
                )
                return cursor.fetchall()

    def get(self, client_id: int):
        with closing(self.connect()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    "SELECT id, cedula, nombres, apellidos FROM clientes WHERE id = %s",
                    (client_id,),
                )
                return cursor.fetchone()

    def create(self, values: dict):
        with closing(self.connect()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """INSERT INTO clientes (cedula, nombres, apellidos)
                       VALUES (%s, %s, %s) RETURNING id""",
                    (values["cedula"], values["nombres"], values["apellidos"]),
                )
                created = {"id": cursor.fetchone()["id"], **values}
            connection.commit()
            return created

    def update(self, client_id: int, values: dict):
        with closing(self.connect()) as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """UPDATE clientes SET cedula = %s, nombres = %s, apellidos = %s
                       WHERE id = %s""",
                    (
                        values["cedula"],
                        values["nombres"],
                        values["apellidos"],
                        client_id,
                    ),
                )
                updated = {"id": client_id, **values} if cursor.rowcount else None
            connection.commit()
            return updated

    def delete(self, client_id: int):
        with closing(self.connect()) as connection:
            with connection.cursor() as cursor:
                cursor.execute("DELETE FROM clientes WHERE id = %s", (client_id,))
                deleted = cursor.rowcount > 0
            connection.commit()
            return deleted
