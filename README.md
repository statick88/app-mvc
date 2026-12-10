# Trabajo práctico MVC Frecuente 2 parcial 2

Proyecto independiente que migra el CRUD de clientes de `6soft2627` a una aplicación sencilla con **Python 3.12 + FastAPI**, **React** y **MariaDB**, y lo amplía con el CRUD de vendedores siguiendo la misma estructura MVC. El proyecto original permanece sin cambios: no se copiaron datos personales, credenciales ni autenticación.

## Stack y requisitos

- Backend: FastAPI, Uvicorn y MariaDB (vía `pymysql`).
- Frontend: React compilado con Node 22 y servido por Nginx.
- Ejecución: Docker Compose, Docker Engine y el complemento `docker compose`.

El compose define la variable `DATABASE_URL` por usted; fuera de compose hay que pasarla a mano (ver *Desarrollo y comprobaciones*).

## Ejecutar con Docker

Desde este directorio:

```sh
docker compose up --build -d --wait
```

Abra [http://localhost:8088](http://localhost:8088). La documentación Swagger está disponible en [http://localhost:8088/api/docs](http://localhost:8088/api/docs).

Para detener los contenedores y conservar los clientes registrados:

```sh
docker compose down
```

Para reiniciar la práctica desde cero (esto **elimina permanentemente** los datos del volumen de MariaDB):

```sh
docker compose down --volumes
```

El navegador solo expone Nginx en `127.0.0.1:8088` y MariaDB en `127.0.0.1:3307`; el backend no publica puertos al host. Nginx reenvía `/api/`, incluido `/api/docs` y `/api/openapi.json`, al servicio FastAPI.

## Recorrido MVC

- **Modelo:** `backend/app/models/clientes.py` y `backend/app/models/vendedores.py` crean sus tablas MariaDB y ejecutan consultas parametrizadas, sin dependencias de HTTP. La conexión vive en `backend/app/db.py`.
- **Controlador:** `backend/app/controllers/clientes.py` y `backend/app/controllers/vendedores.py` exponen las rutas FastAPI, validan con los schemas de `backend/app/schemas.py` y traducen los errores del modelo a códigos HTTP.
- **Vista:** `frontend/src/App.jsx` define las entidades y las pestañas; `frontend/src/CrudPanel.jsx` es el panel reutilizable de formulario, lista, búsqueda, edición y eliminación.

Ejemplo de flujo: navegador → React → HTTP `/api/clientes` (o `/api/vendedores`) → controlador → modelo → MariaDB → JSON → React. La base `mvc` contiene las tablas `clientes` y `vendedores` y vive en el volumen nombrado `db_data`, por lo que persiste al recrear contenedores mientras no se use `down --volumes`.

## Migración funcional

| Archivo/responsabilidad anterior | Equivalente en este proyecto |
|---|---|
| Listado y búsqueda de clientes | `GET /api/clientes?q=` y la tabla React |
| Formulario de alta de tres campos | `POST /api/clientes` y el formulario React |
| Edición de clientes | `PUT /api/clientes/{id}` y modo de edición React |
| Eliminación de clientes | `DELETE /api/clientes/{id}` y confirmación React |
| Acceso a base de datos SQL | Modelo MariaDB en `backend/app/models/clientes.py` |
| Ampliación a otra entidad (vendedores) | Modelo, controlador, schemas y pestaña propios sin modificar el código de clientes |

La migración corrige de forma intencional los defectos de actualización y eliminación que apuntaban a clases de ciclos en el código anterior. MariaDB se ejecuta en contenedor para mantener una entrega local, portable y persistente con Docker.

Dos detalles de dialecto quedan resueltos en `backend/app/db.py` y en los modelos: MariaDB usa `%s` como marcador de parámetro, exige `CONCAT()` (su operador `||` es un OR lógico) y `VARCHAR` para las columnas con índice único; el flag `FOUND_ROWS` conserva el comportamiento de SQLite al actualizar una fila sin cambiar ningún valor.

## Desarrollo y comprobaciones

Levante primero la base y luego el backend desde `backend/`:

```sh
docker compose up -d db
uv sync --locked
DATABASE_URL="mariadb://mvc:mvc@127.0.0.1:3307/mvc" uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
uv run pytest -q
```

Las pruebas usan la misma base (`TEST_DATABASE_URL` la sobrescribe) y **vacían las tablas antes de cada caso**, así que los datos que tenga cargados en la aplicación no sobreviven a un `pytest`. Sin una base accesible, la suite se detiene con un mensaje que indica cómo levantarla.

Y el frontend desde `frontend/`:

```sh
npm ci
npm test -- --reporter=verbose
npm run build
npm run dev
```

En desarrollo, Vite atiende en `http://127.0.0.1:5173` y reenvía `/api` al backend local en el puerto 8000.

Con la composición iniciada, la comprobación pública de la API se ejecuta desde la raíz del proyecto:

```sh
python scripts/smoke.py
```

El smoke test crea un cliente sintético único, verifica CRUD, búsqueda y rechazos sin mutación, y limpia únicamente ese cliente incluso ante un error.

## Verificación y capturas

- 33 pruebas de API (16 de clientes, 17 de vendedores) aprobadas contra MariaDB 11 y 7 pruebas de interfaz aprobadas; compilación de React exitosa.
- Ambos contenedores saludables y 26 comprobaciones HTTP reales aprobadas.
- CRUD completo comprobado en navegador; datos persistentes después de `docker compose down` y `up`.
- Las pruebas emiten una advertencia de deprecación de Starlette sobre `httpx`; no afecta su resultado.

Capturas con datos ficticios: [escritorio](docs/evidencia/desktop.png) y [móvil](docs/evidencia/mobile.png).
En móvil se conservan todos los campos; la tabla permite desplazamiento horizontal.

Regresión visual opcional, si tiene Playwright CLI instalado:

```sh
playwright-cli open http://localhost:8088
playwright-cli run-code --filename=scripts/check-mobile.js
```

El check crea y elimina únicamente su propio cliente de prueba y verifica que la cédula siga visible a 390 px.

## Despliegue en Render

**Render no ofrece MySQL ni MariaDB**: sus datastores son Render Postgres y Render Key Value (Redis), y los blueprints solo pueden aprovisionar Postgres. Como el backend de este proyecto habla MariaDB, el blueprint no puede provisionar la base por sí solo.

El blueprint [`render.yaml`](render.yaml) sigue definiendo la topología en dos servicios sobre el plan gratis:

- **`app-mvc-api`** — Web Service con runtime Docker: construye `backend/Dockerfile`, escucha en el puerto 8000 y expone `/api/health` como health check. Declara `DATABASE_URL` con `sync: false`, para que se configure desde el panel de Render.
- **`app-mvc-web`** — Static Site: compila el frontend (`npm ci && npm run build`) y publica `frontend/dist`, con una regla *rewrite* de `/api/*` hacia la URL pública del API (el mismo papel que cumple `nginx.conf` en el compose local).

Opciones para que el servicio del API arranque:

1. **Base MariaDB externa** (por ejemplo un plan gratuito de Aiven, Railway o Clever Cloud): crear la base, pegar su URL en `DATABASE_URL` dentro de Render y dejar que el blueprint despliegue los dos servicios.
2. **Presentar solo en local**: no tocar Render y usar `docker compose up --build`, que ya levanta MariaDB incluida.

Sin `DATABASE_URL`, el servicio del API falla al arrancar con el mensaje `DATABASE_URL is required, for example mariadb://user:pass@localhost:3306/mvc`.

Limitaciones del plan gratis: el servicio se duerme tras un periodo de inactividad (el primer arranque tarda alrededor de un minuto) y no hay disco persistente, así que cualquier base incluida en la imagen sería efímera; por eso la opción 1 apunta a una base externa.

## Video y repositorio

Código fuente publicado: [statick88/app-mvc](https://github.com/statick88/app-mvc).

El video de demostración queda pendiente de la grabación y publicación por el estudiante; no se incluye un enlace ficticio. El enlace anterior corresponde al repositorio, no a una aplicación desplegada en la nube.
