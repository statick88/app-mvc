# Frontend de clientes y vendedores

Vista React del trabajo práctico MVC de UNIANDES. Consume `/api/clientes` y `/api/vendedores` del mismo origen; conserva el CRUD independiente de cada entidad.

## Desarrollo

```bash
npm ci
npm run dev
```

Vite redirige `/api` al backend local `http://127.0.0.1:8000` durante el desarrollo. Tailwind CSS 4 se integra con `@tailwindcss/vite` y se compila en el build, sin CDN.

## Interfaz e identidad

- Encabezado institucional, navegación por entidad, registro antes del directorio y búsqueda explícita por nombre.
- Espacio de trabajo dividido en escritorio: formulario lateral de una columna y directorio en el ancho restante. En móvil y tableta conserva el orden de lectura formulario–directorio en una columna; la tabla mantiene todos los campos con desplazamiento horizontal accesible.
- Controles etiquetados, foco visible, enlace para saltar al contenido y confirmación de eliminación con foco contenido, Escape y retorno al botón de origen.
- Estados de carga, error, colección vacía y resultados vacíos. Los errores de guardado conservan los valores ingresados.
- Logo original sin modificaciones, servido localmente desde `src/assets/logo-uniandes.png`: [fuente oficial UNIANDES](https://www.uniandes.edu.ec/wp-content/uploads/2020/12/logo-uniandes-inspira-.png).
- Azul y neutrales observados en [la web oficial](https://www.uniandes.edu.ec/); tokens en `src/styles.css`. Son referencias del sitio, no un manual formal de marca. Tipografía de sistema, sin descargas externas.
- La [referencia Brandfetch solicitada](https://brandfetch.com/uniandes.edu.ec?view=library&library=default&collection=fonts) devolvió HTTP 403 al consultarla; no se atribuyen fuentes ni colores no verificados.

## Comprobaciones

```bash
npm test -- --reporter=verbose
npm run build
```

Las pruebas cubren la identidad y el acceso por teclado, además del CRUD, búsqueda, errores y aislamiento de clientes y vendedores. Para revisar visualmente el build: `npm exec vite preview -- --host 127.0.0.1`.
