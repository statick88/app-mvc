# Frontend de clientes

Vista React para el CRUD de clientes del trabajo práctico MVC. Consume la API del mismo origen en `/api/clientes`.

## Desarrollo

```bash
npm install
npm run dev
```

Vite redirige `/api` al backend local `http://127.0.0.1:8000` durante el desarrollo.

## Comprobaciones

```bash
npm test -- --reporter=verbose
npm run build
```

La pantalla permite listar, buscar explícitamente por nombre, crear, editar y eliminar clientes con confirmación. Incluye estados de carga, error, colección vacía y resultados vacíos.
