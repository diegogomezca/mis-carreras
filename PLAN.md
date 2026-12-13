# Plan — «Mis carreras»

Aprobado el 2026-12-13 con las opciones por defecto.

## Decisiones
- **Orden:** año más reciente arriba.
- **Globos:** dos estilos, `aerostatico` (por defecto) y `burbuja`, elegibles en `src/config.ts`.
  El tamaño crece de forma moderada con la distancia.
- **Web pública** en GitHub Pages (desplegada con GitHub Actions).
- **Resumen del año:** nº de carreras, km totales y mejor ritmo; distintivo de marca personal
  (5K, 10K, media y maratón) en los globos.
- Campos opcionales `tipo` (asfalto | trail | pista) y `estado` (terminada | dnf).
- **Detalle** en página propia `/carreras/<carpeta>/` con View Transitions (parece un modal,
  pero tiene una URL que se puede compartir).

## Stack
Astro + TypeScript. Las colecciones de contenido leen `races/*/race.md` y un esquema Zod las valida
(el script de alta usa el mismo esquema). `astro:assets` genera WebP con carga diferida,
PhotoSwipe hace de visor de fotos y el gráfico de ritmo es SVG generado al compilar.
El script usa `sharp` para las imágenes y `fast-xml-parser` / `fit-file-parser` para GPX, TCX y FIT.

## Modelo de datos
- `race.md`: frontmatter con `titulo`, `fecha`, `lugar`, `distanciaKm`, `tiempo`, `dorsal`,
  `tipo?`, `estado?`, `enlace?` y, debajo, el comentario en Markdown.
- `parciales.json`: `{ fuente, distanciaRegistradaKm?, parciales: [{ km, distanciaM, tiempoS, desnivelPos?, desnivelNeg?, fcMedia? }] }`.
- Se calculan solos: ritmo medio, ritmo de cada parcial, diferencia con la media, km más rápido y
  más lento (sin contar un último parcial de menos de 500 m), primera mitad frente a segunda y
  resúmenes por año.

## Fases
1. Base: proyecto, esquema, validación, cálculos con tests y 3 carreras de ejemplo.
2. Línea de tiempo con globos, vista previa y movimiento reducido.
3. Detalle: cabecera, datos, galería, comentario, navegación y Open Graph.
4. Análisis: lectores GPX/TCX/FIT, tabla, gráfico y resumen.
5. Scripts `nueva-carrera`, `validar` y `reprocesar`; pulido; despliegue; README.
