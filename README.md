# Mis carreras

Un álbum web de todas las carreras que corro. La portada es una línea de tiempo por años y cada
carrera es un globo con la foto del dorsal. Al pulsarlo se abre su página: datos, fotos, mis
sensaciones y un análisis kilómetro a kilómetro.

Es una web **estática** hecha con [Astro](https://astro.build): no tiene servidor ni base de datos.
Cada carrera es una carpeta con archivos dentro de `races/`.

---

## Índice

1. [Empezar](#empezar)
2. [Añadir una carrera](#añadir-una-carrera)
3. [Cómo es la carpeta de una carrera](#cómo-es-la-carpeta-de-una-carrera)
4. [Editar una carrera después](#editar-una-carrera-después)
5. [Publicar la web gratis en GitHub Pages](#publicar-la-web-gratis-en-github-pages)
6. [Personalizar](#personalizar)
7. [Comandos](#comandos)
8. [Problemas frecuentes](#problemas-frecuentes)

---

## Empezar

Necesitas [Node.js](https://nodejs.org) **22.23 o superior** (recomendado: 24 LTS).

```powershell
npm install
npm run dev
```

Abre <http://localhost:4321>. La web se actualiza sola al cambiar cualquier archivo.

> Las 3 carreras que trae son **ejemplos con datos ficticios**. Cuando añadas las tuyas, borra sus
> carpetas de `races/` (las que empiezan por `2024-03-17-10k-ribera…`, `2024-11-24-media-maraton…`
> y `2025-10-19-maraton-del-puerto`).

---

## Añadir una carrera

### Con el asistente (recomendado)

```powershell
npm run nueva-carrera
```

Te pregunta, uno a uno:

| Pregunta | Ejemplo | Notas |
|---|---|---|
| Título | `Media Maratón de Sevilla` | |
| Fecha | `2025-02-23` | Formato AAAA-MM-DD |
| Lugar | `Sevilla` | |
| Distancia | Media maratón | 5K, 10K, media, maratón u otra |
| Tiempo final | `1:44:30` | `H:MM:SS` o `MM:SS`. Te dice el ritmo medio al momento |
| Tipo | Asfalto | Asfalto, trail o pista |
| ¿La terminaste? | Sí | Si no, se marca como DNF |
| Foto del dorsal | *(arrastra el archivo a la terminal)* | JPG, PNG, HEIC… |
| Carpeta con más fotos | *(arrastra la carpeta)* | Opcional |
| Parciales | Desde un archivo | GPX/TCX/FIT, a mano o ninguno |
| Enlace | `https://www.strava.com/activities/…` | Opcional |
| Comentario | `¡Qué día!` | Opcional; luego puedes escribir más |

El asistente:

- crea la carpeta `races/AAAA-MM-DD-nombre/`,
- **reduce las fotos** (máximo 2400 px), las gira según la cámara y **les quita los metadatos,
  incluida la ubicación GPS**,
- copia el archivo de actividad y **calcula los parciales** de cada kilómetro,
- **comprueba** que todo está bien y te enseña un resumen (km más rápido, más lento, mitades).

Después, abre el `race.md` de la carpeta nueva y escribe tus sensaciones con calma.

### ¿De dónde saco el GPX, TCX o FIT?

- **Strava** (en el ordenador): abre la actividad → menú **«…»** → **Exportar GPX**.
- **Garmin Connect** (en el ordenador): abre la actividad → icono del **engranaje** →
  **Exportar original** (te da un `.zip` con el `.fit` dentro; descomprímelo) o **Exportar a TCX/GPX**.
- Coros, Suunto, Polar… casi todas permiten exportar GPX o FIT desde la web.

Si el archivo trae la distancia que midió el reloj (TCX y FIT la traen), se usa esa, que es más
fiable que recalcularla con el GPS.

### Parciales escritos a mano

Si eliges «Escribirlos a mano», escribe el tiempo de cada kilómetro separado por espacios:

```
4:51 4:46 4:47 4:49 4:48 5:02 4:50 4:44 4:37 4:38
```

En distancias con decimales (21,0975 o 42,195) el último tramo corto es opcional: en una media
puedes poner 21 o 22 tiempos.

---

## Cómo es la carpeta de una carrera

```
races/
└─ 2025-02-23-media-maraton-de-sevilla/
   ├─ race.md            ← datos + tu comentario
   ├─ dorsal.jpg         ← portada del globo y cabecera
   ├─ fotos/             ← 01.jpg, 02.jpg… (se muestran en orden de nombre)
   ├─ actividad.fit      ← opcional (.gpx, .tcx o .fit)
   └─ parciales.json     ← lo genera el asistente (o lo escribes a mano)
```

El **nombre de la carpeta** es también la dirección de la página
(`/carreras/2025-02-23-media-maraton-de-sevilla/`). Debe empezar por la misma fecha del `race.md`
y no llevar tildes, eñes, mayúsculas ni espacios.

### `race.md`

```markdown
---
titulo: "Media Maratón de Sevilla"
fecha: 2025-02-23
lugar: "Sevilla"
distanciaKm: 21.0975
tiempo: "1:44:30"
dorsal: ./dorsal.jpg
tipo: asfalto
---
Aquí va el comentario, en **Markdown**: negritas, _cursivas_, listas, citas…

> Una frase que leí en una pancarta.
```

| Campo | Obligatorio | Formato |
|---|---|---|
| `titulo` | sí | texto |
| `fecha` | sí | `AAAA-MM-DD` |
| `lugar` | sí | texto |
| `distanciaKm` | sí | número con **punto** decimal: `21.0975` |
| `tiempo` | sí | `"H:MM:SS"` o `"MM:SS"`, mejor entre comillas |
| `dorsal` | sí | ruta a la foto, normalmente `./dorsal.jpg` |
| `tipo` | no | `asfalto` (por defecto), `trail` o `pista` |
| `estado` | no | `terminada` (por defecto) o `dnf` |
| `enlace` | no | URL completa (`https://…`) |

El **ritmo medio** no se escribe: se calcula con la distancia y el tiempo.

### `parciales.json`

```json
{
  "fuente": "manual",
  "parciales": [
    { "km": 1, "distanciaM": 1000, "tiempoS": 291 },
    { "km": 2, "distanciaM": 1000, "tiempoS": 286, "desnivelPos": 12, "desnivelNeg": 3, "fcMedia": 152 }
  ]
}
```

`tiempoS` va en segundos. `desnivelPos`, `desnivelNeg` (metros) y `fcMedia` (pulsaciones) son
opcionales. Solo el último parcial puede medir menos de 1000 m.

---

## Editar una carrera después

- **Cambiar datos o el comentario:** edita `race.md`.
- **Añadir fotos:** cópialas a la carpeta `fotos/` (JPG, PNG, WebP o AVIF). Si vienen del móvil,
  es mejor pasarlas por el asistente, que las reduce y les quita la ubicación GPS; si las copias
  tal cual, la web también se verá bien, pero el repositorio pesará más.
- **Cambiar el archivo de actividad:** sustituye el `.gpx`/`.tcx`/`.fit` de la carpeta y ejecuta:

  ```powershell
  npm run reprocesar -- races/2025-02-23-media-maraton-de-sevilla
  ```

  Con `--todas` recalcula todas. Si la carrera tiene parciales escritos a mano, no se tocan salvo
  que añadas `--forzar`.
- **Comprobar que todo está bien:**

  ```powershell
  npm run validar
  ```

  Los errores dicen qué falla y dónde, por ejemplo:
  `tiempo: formato H:MM:SS o MM:SS (recibido "3h28")`.

---

## Publicar la web gratis en GitHub Pages

Solo hay que hacerlo una vez. Después, cada vez que subas cambios, la web se actualiza sola en
un par de minutos.

> ⚠️ En GitHub Pages gratuito la web es **pública**: cualquiera con el enlace verá los dorsales,
> las fotos y los comentarios.

1. **Crea una cuenta** en <https://github.com> si no la tienes.
2. **Crea un repositorio nuevo** en <https://github.com/new>:
   - Nombre: `mis-carreras` (o el que quieras).
   - Público.
   - **No** marques «Add a README» (ya hay uno).
3. **Sube el proyecto.** En la terminal, dentro de esta carpeta (cambia `TU-USUARIO`):

   ```powershell
   git init
   ```
   ```powershell
   git add .
   ```
   ```powershell
   git commit -m "Primera versión de Mis carreras"
   ```
   ```powershell
   git branch -M main
   ```
   ```powershell
   git remote add origin https://github.com/TU-USUARIO/mis-carreras.git
   ```
   ```powershell
   git push -u origin main
   ```

4. **Activa GitHub Pages:** en el repositorio, ve a **Settings → Pages** y en **Source** elige
   **GitHub Actions**.
5. **Espera a que termine:** en la pestaña **Actions** verás «Publicar en GitHub Pages». Cuando
   tenga el ✓ verde, tu web estará en:

   `https://TU-USUARIO.github.io/mis-carreras/`

   Si alguna vez falla, abre la ejecución en rojo: el paso «Construir la web» dice qué carrera
   tiene un error.

**Para publicar cambios** (por ejemplo, una carrera nueva):

```powershell
git add .
```
```powershell
git commit -m "Añade la Media Maratón de Sevilla"
```
```powershell
git push
```

**Dominio propio (opcional):** en **Settings → Pages → Custom domain** escribe tu dominio y sigue
las instrucciones de GitHub para el DNS. La web se adapta sola a la nueva dirección.

El flujo está en `.github/workflows/publicar.yml`: instala, pasa los tests, construye con la
dirección correcta y publica.

---

## Personalizar

- **Estilo de los globos, título y subtítulo:** `src/config.ts`.
  `estiloGlobo: 'aerostatico'` o `'burbuja'`.
- **Colores y tipografías:** variables al principio de `src/styles/global.css` (tiene modo claro
  y oscuro).
- **Colores por tipo de carrera:** `src/lib/estilo.ts`.

---

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Web en local con recarga automática (<http://localhost:4321>) |
| `npm run nueva-carrera` | Asistente para añadir una carrera |
| `npm run validar` | Comprueba todas las carreras |
| `npm run reprocesar -- <carpeta>` | Recalcula los parciales desde el GPX/TCX/FIT |
| `npm run build` | Valida y genera la web final en `dist/` |
| `npm run preview` | Sirve `dist/` para verla tal como quedará publicada |
| `npm test` | Pasa los tests |
| `npm run comprobar` | Tipos + tests + validación (todo de una vez) |
| `npm run ejemplos` | Vuelve a generar las 3 carreras de ejemplo |

---

## Problemas frecuentes

**«la carpeta empieza por 2025-02-23 pero la fecha del race.md es 2025-02-22»**
Cambia el nombre de la carpeta o la fecha para que coincidan.

**«tiempo: formato H:MM:SS o MM:SS»**
Escribe el tiempo con dos puntos: `"1:44:30"` o `"47:52"`.

**«distanciaKm: … debe ser un número»**
Usa punto decimal, no coma: `21.0975`.

**El ritmo del gráfico no coincide con el ritmo medio de arriba.**
Es normal: el reloj casi nunca marca la distancia oficial. Los parciales usan la distancia del
reloj y los datos principales, la oficial. La página lo explica debajo de la tabla.

**No puedo arrastrar archivos a la terminal.**
Pega la ruta. En el Explorador de Windows: clic derecho sobre el archivo → **Copiar como ruta**.
Las comillas que añade Windows no molestan.

---

## Cómo está hecho

```
src/
├─ content.config.ts     colección de carreras (lee races/*/race.md) y su esquema
├─ config.ts             ajustes de la web
├─ lib/                  cálculos: tiempos, ritmos, análisis, resúmenes, posición de los globos
├─ components/           Globo, SeccionAno, Galeria, AnalisisKm
├─ layouts/Base.astro
└─ pages/                portada, detalle de cada carrera y 404
scripts/
├─ nueva-carrera.ts · validar.ts · reprocesar.ts · generar-ejemplos.ts
└─ lib/                  lectores GPX/TCX/FIT, cálculo de parciales, alta y validación
tests/                   tests de cálculos, formatos y alta de carreras
```

- Las imágenes se convierten a **WebP** en varios tamaños y se cargan de forma diferida.
- El paso a la página de detalle usa *View Transitions*; las animaciones se desactivan si el
  sistema pide **reducir el movimiento**.
- El visor de fotos es [PhotoSwipe](https://photoswipe.com); los archivos FIT se leen con el
  [SDK oficial de Garmin](https://developer.garmin.com/fit/).
