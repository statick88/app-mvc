# Trabajo práctico MVC Frecuente 2 parcial 2

Proyecto independiente que migra el CRUD de clientes de `6soft2627` a una aplicación sencilla con **Python 3.12 + FastAPI**, **React** y **SQLite**, y lo amplía con el CRUD de vendedores siguiendo la misma estructura MVC. El proyecto original permanece sin cambios: no se copiaron datos personales, credenciales ni autenticación.

## Stack y requisitos

- Backend: FastAPI, Uvicorn y SQLite.
- Frontend: React compilado con Node 22 y servido por Nginx.
- Ejecución: Docker Compose, Docker Engine y el complemento `docker compose`.

No se requieren variables de entorno, contraseñas ni servicios externos.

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

Para reiniciar la práctica desde cero (esto **elimina permanentemente** los datos del volumen SQLite):

```sh
docker compose down --volumes
```

El navegador solo expone Nginx en `127.0.0.1:8088`; el backend no publica puertos al host. Nginx reenvía `/api/`, incluido `/api/docs` y `/api/openapi.json`, al servicio FastAPI.

## Recorrido MVC

- **Modelo:** `backend/app/models/clientes.py` y `backend/app/models/vendedores.py` crean sus tablas SQLite y ejecutan consultas parametrizadas, sin dependencias de HTTP.
- **Controlador:** `backend/app/controllers/clientes.py` y `backend/app/controllers/vendedores.py` exponen las rutas FastAPI, validan con los schemas de `backend/app/schemas.py` y traducen los errores del modelo a códigos HTTP.
- **Vista:** `frontend/src/App.jsx` define las entidades y las pestañas; `frontend/src/CrudPanel.jsx` es el panel reutilizable de formulario, lista, búsqueda, edición y eliminación.

Ejemplo de flujo: navegador → React → HTTP `/api/clientes` (o `/api/vendedores`) → controlador → modelo → SQLite → JSON → React. La base `clientes.db` contiene las tablas `clientes` y `vendedores` y vive en el volumen nombrado `clientes_data`, montado en `/data`, por lo que persiste al recrear contenedores mientras no se use `down --volumes`.

## Migración funcional

| Archivo/responsabilidad anterior | Equivalente en este proyecto |
|---|---|
| Listado y búsqueda de clientes | `GET /api/clientes?q=` y la tabla React |
| Formulario de alta de tres campos | `POST /api/clientes` y el formulario React |
| Edición de clientes | `PUT /api/clientes/{id}` y modo de edición React |
| Eliminación de clientes | `DELETE /api/clientes/{id}` y confirmación React |
| Acceso a base de datos SQL | Modelo SQLite local en `backend/app/models/clientes.py` |
| Ampliación a otra entidad (vendedores) | Modelo, controlador, schemas y pestaña propios sin modificar el código de clientes |

La migración corrige de forma intencional los defectos de actualización y eliminación que apuntaban a clases de ciclos en el código anterior. SQLite se eligió en lugar de la base de datos original para mantener una entrega local, portable y persistente con Docker; el intercambio es que no está pensada para concurrencia de un servidor multiusuario.

## Desarrollo y comprobaciones

Sin Docker, ejecute el backend desde `backend/`:

```sh
uv sync --locked
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
uv run pytest -q
```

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

- 33 pruebas de API (16 de clientes, 17 de vendedores) y 7 pruebas de interfaz aprobadas; compilación de React exitosa.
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

El blueprint [`render.yaml`](render.yaml) define la topología en dos servicios sobre el plan gratis:

- **`app-mvc-api`** — Web Service con runtime Docker: construye `backend/Dockerfile`, escucha en el puerto 8000 y expone `/api/health` como health check.
- **`app-mvc-web`** — Static Site: compila el frontend (`npm ci && npm run build`) y publica `frontend/dist`, con una regla *rewrite* de `/api/*` hacia la URL pública del API (el mismo papel que cumple `nginx.conf` en el compose local).

Pasos:

1. Crear la cuenta en Render y elegir **New → Blueprint**, conectando el repositorio `statick88/app-mvc`.
2. Render detecta `render.yaml` y crea los dos servicios; esperar el primer deploy.
3. Comprobar con `python scripts/smoke.py https://app-mvc-web.onrender.com` (26 comprobaciones) y abrir `https://app-mvc-web.onrender.com/api/docs`.

Limitaciones del plan gratis: el servicio se duerme tras un periodo de inactividad (el primer arranque tarda alrededor de un minuto) y no hay disco persistente, así que **SQLite es efímero**: los datos cargados desaparecen en cada reinicio. Para la presentación, reingresar los datos antes de grabar o sembrar una demo.

## Video y repositorio

Código fuente publicado: [statick88/app-mvc](https://github.com/statick88/app-mvc).

El video de demostración queda pendiente de la grabación y publicación por el estudiante; no se incluye un enlace ficticio. El enlace anterior corresponde al repositorio, no a una aplicación desplegada en la nube.
