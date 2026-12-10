# Trabajo práctico MVC Frecuente 2 parcial 2

Proyecto independiente que migra el CRUD de clientes de `6soft2627` a una aplicación sencilla con **Python 3.12 + FastAPI**, **React** y **PostgreSQL**, y lo amplía con el CRUD de vendedores siguiendo la misma estructura MVC. El proyecto original permanece sin cambios: no se copiaron datos personales, credenciales ni autenticación.

## Stack y requisitos

- Backend: FastAPI, Uvicorn y PostgreSQL (vía `psycopg` 3).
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

Para reiniciar la práctica desde cero (esto **elimina permanentemente** los datos del volumen de PostgreSQL):

```sh
docker compose down --volumes
```

El navegador solo expone Nginx en `127.0.0.1:8088` y PostgreSQL en `127.0.0.1:5433`; el backend no publica puertos al host. Nginx reenvía `/api/`, incluido `/api/docs` y `/api/openapi.json`, al servicio FastAPI.

## Recorrido MVC

- **Modelo:** `backend/app/models/clientes.py` y `backend/app/models/vendedores.py` crean sus tablas PostgreSQL y ejecutan consultas parametrizadas, sin dependencias de HTTP. La conexión vive en `backend/app/db.py`.
- **Controlador:** `backend/app/controllers/clientes.py` y `backend/app/controllers/vendedores.py` exponen las rutas FastAPI, validan con los schemas de `backend/app/schemas.py` y traducen los errores del modelo a códigos HTTP.
- **Vista:** `frontend/src/App.jsx` define las entidades y las pestañas; `frontend/src/CrudPanel.jsx` es el panel reutilizable de formulario, lista, búsqueda, edición y eliminación.

Ejemplo de flujo: navegador → React → HTTP `/api/clientes` (o `/api/vendedores`) → controlador → modelo → PostgreSQL → JSON → React. La base `mvc` contiene las tablas `clientes` y `vendedores` y vive en el volumen nombrado `pg_data`, por lo que persiste al recrear contenedores mientras no se use `down --volumes`.

## Migración funcional

| Archivo/responsabilidad anterior | Equivalente en este proyecto |
|---|---|
| Listado y búsqueda de clientes | `GET /api/clientes?q=` y la tabla React |
| Formulario de alta de tres campos | `POST /api/clientes` y el formulario React |
| Edición de clientes | `PUT /api/clientes/{id}` y modo de edición React |
| Eliminación de clientes | `DELETE /api/clientes/{id}` y confirmación React |
| Acceso a base de datos SQL | Modelo PostgreSQL en `backend/app/models/clientes.py` |
| Ampliación a otra entidad (vendedores) | Modelo, controlador, schemas y pestaña propios sin modificar el código de clientes |

La migración corrige de forma intencional los defectos de actualización y eliminación que apuntaban a clases de ciclos en el código anterior. PostgreSQL se ejecuta en contenedor para mantener una entrega local, portable y persistente con Docker.

Tres detalles de PostgreSQL quedan resueltos en `backend/app/db.py` y en los modelos: la columna de identidad usa `SERIAL` y el alta devuelve el id con `INSERT ... RETURNING id`; la búsqueda usa `strpos(lower(concat(...)))`, que trata el texto literal igual que la consulta anterior; y `TRUNCATE ... RESTART IDENTITY` es lo que reinicia los identificadores entre pruebas (un `TRUNCATE` simple no lo hace). La conexión hace `commit()` explícito tras cada escritura: cerrar una conexión sin confirmar revierte la transacción.

## Desarrollo y comprobaciones

Levante primero la base y luego el backend desde `backend/`:

```sh
docker compose up -d db
uv sync --locked
DATABASE_URL="postgres://mvc:mvc@127.0.0.1:5433/mvc" uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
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

- 33 pruebas de API (16 de clientes, 17 de vendedores) aprobadas contra PostgreSQL 17 y 7 pruebas de interfaz aprobadas; compilación de React exitosa.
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

El blueprint [`render.yaml`](render.yaml) define la topología completa en tres recursos sobre el plan gratis:

- **`app-mvc-db`** — Render Postgres gestionado (`plan: free`, PostgreSQL 17). Es el mismo plan gratis que ya usaba este proyecto para sus servicios.
- **`app-mvc-api`** — Web Service con runtime Docker: construye `backend/Dockerfile`, escucha en el puerto 8000 y expone `/api/health` como health check. Recibe `DATABASE_URL` automáticamente desde `app-mvc-db` mediante `fromDatabase`, así que **no hay que configurar nada en el panel**.
- **`app-mvc-web`** — Static Site: compila el frontend (`npm ci && npm run build`), publica `frontend/dist` y reescribe `/api/*` hacia la URL pública del API (el mismo papel que cumple `nginx.conf` en el compose local).

Sincronice con:

```sh
render ea blueprints plan render.yaml
render ea blueprints create render.yaml
render ea blueprints approve <id>
```

Tres avisos importantes:

1. **La base gratuita caduca.** Render elimina las instancias de Postgres gratis 30 días después de crearlas (`free.md`). Para una entrega que deba durar, cambie `plan: free` por un plan de pago en `render.yaml`.
2. **El rewrite apunta a un subdominio con sufijo.** Cuando Render crea los servicios les añade un sufijo (`app-mvc-api-057k.onrender.com`). La especificación del blueprint no admite interpolación en `routes.destination`, así que el valor está escrito a mano. Si recrea los servicios, actualícelo con el subdominio nuevo.
3. **El servicio gratis se duerme** tras 15 minutos sin tráfico HTTP y el primer arranque tarda alrededor de un minuto.

Si prefiere no usar Render, `docker compose up --build` levanta la misma aplicación con PostgreSQL incluida, sin nada que configurar.

## Video y repositorio

Código fuente publicado: [statick88/app-mvc](https://github.com/statick88/app-mvc).

El video de demostración queda pendiente de la grabación y publicación por el estudiante; no se incluye un enlace ficticio. El enlace anterior corresponde al repositorio, no a una aplicación desplegada en la nube.
