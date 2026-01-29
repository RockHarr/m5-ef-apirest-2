# API REST 2 — Clase `GhibliAPI` + Botones (Vanilla ES6+)

## Objetivo del Ejercicio

Implementar la clase **`GhibliAPI`** que encapsula el endpoint `https://ghibliapi.vercel.app/films/` y expone métodos para:

- Listar por consola **títulos + director**
- Listar por consola **título + año**
- Mostrar un **prompt** para ingresar un **año** y listar películas de ese año
- Listar por consola **título + descripción**
- Listar por consola **IDs**

Además, un script que muestra estos métodos mediante **botones HTML**.

## Ejecutar

Abrir `index.html` en el navegador.  
Recomendado: abrir DevTools → Console para ver `console.table()`.

## Flujo (Mermaid)

```mermaid
flowchart TD
  A[Click botón] --> B[UI llama método de GhibliAPI]
  B --> C{¿Cache existe?}
  C -- No --> D[fetch /films]
  D --> E[Guardar cache + timestamp]
  C -- Sí --> F[Usar cache]
  E --> G[console.table según método]
  F --> G
  G --> H[Render UI + toast]
  B --> I{Prompt año?}
  I -- Sí --> J[Modal año]
  J --> K[Filtrar por release_date]
  K --> G
```

## Assets

- **`assets/hero-gbs.webp`**: Imagen de portada/hero generada con Nano Banana Pro.
- **Uso**: Fondo decorativo (sin texto ni logos), optimizada para `background-size: cover`.

## Notas de calidad

- **UI Dark Moderna**: Basada en fuente _Outfit_, accesible (focus visible + aria-live).
- **Prompt Custom**: Modal propio para la selección de año (más “chulo” que `window.prompt`).
- **Cache Interno**: Implementación de sistema de cache para realizar el `fetch` solo la primera vez.
