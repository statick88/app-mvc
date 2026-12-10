# Backend: modelo y controlador

Python 3.12, FastAPI y SQLite (biblioteca estándar). Desde esta carpeta:

```sh
uv sync --locked
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
uv run pytest -q
```

`app/models/clientes.py` contiene las consultas parametrizadas y las transacciones.
`app/controllers/clientes.py` recibe las peticiones, valida con los esquemas y llama al modelo.
La vista vive en React, fuera de este servicio. No se agrega una capa de servicios innecesaria.

| Método | Ruta | Resultado |
|---|---|---|
| GET | /api/health | Estado del proceso |
| GET | /api/clientes?q=texto | Lista, filtrada por cédula/nombres/apellidos |
| GET | /api/clientes/{id} | Cliente o 404 |
| POST | /api/clientes | Crea; 201 |
| PUT | /api/clientes/{id} | Reemplaza los tres campos; 200 o 404 |
| DELETE | /api/clientes/{id} | Elimina; 204 o 404 |

POST/PUT reciben `{"cedula":"DEMO-001","nombres":"Ana","apellidos":"Ejemplo"}`.
Los espacios externos se eliminan; los campos vacíos o demasiado largos devuelven 422.
Límites: cédula 20, nombres y apellidos 100 caracteres. Cédula duplicada: 409.
La búsqueda usa coincidencia literal, sin distinguir mayúsculas ASCII (limitación de SQLite).
Las pruebas usan bases temporales independientes y verifican que un rechazo no altere registros.

Datos iniciales vacíos. La base se crea al iniciar, no al importar. Se puede configurar
`DATABASE_PATH`; por defecto usa `data/clientes.db`. Swagger: `/api/docs`.
