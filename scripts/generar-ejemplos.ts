// Genera las 3 carreras de ejemplo (datos ficticios) con sus imágenes.
// Uso: npm run ejemplos   (sobrescribe solo las carpetas de ejemplo)
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { leerGpx } from './lib/gpx.ts';
import { calcularParciales } from './lib/parciales.ts';
import { parseTiempo } from '../src/lib/tiempo.ts';

const RAIZ = join(import.meta.dirname, '..', 'races');

interface Ejemplo {
  carpeta: string;
  frontmatter: string;
  comentario: string;
  dorsal: { numero: string; nombre: string; color: string; acento: string };
  paletas: Array<[string, string, string, string]>; // cielo arriba, cielo abajo, colinas cerca, colinas lejos
  parciales: 'gpx' | 'manual' | 'ninguno';
}

const ejemplos: Ejemplo[] = [
  {
    carpeta: '2024-03-17-10k-ribera-del-rio',
    frontmatter: `titulo: 10K Ribera del Río
fecha: 2024-03-17
lugar: Sevilla
distanciaKm: 10
tiempo: "47:52"
dorsal: ./dorsal.jpg
tipo: asfalto`,
    comentario: `Mi **primer 10K** con dorsal. Salí con miedo a reventar y acabé apretando los dientes
en los dos últimos kilómetros, con el río a la izquierda y la gente animando en el puente.

- Calentamiento corto, demasiados nervios.
- El km 6 se me hizo eterno con el viento de cara.
- Meta: _por debajo de 48 minutos_, que era el objetivo secreto.

> «El que no se cansa, no llega». Lo ponía en una pancarta del km 8.`,
    dorsal: { numero: '1742', nombre: '10K RIBERA DEL RÍO', color: '#e4572e', acento: '#ffc857' },
    paletas: [
      ['#9fd3f0', '#fde8c8', '#6a994e', '#a7c957'],
      ['#ffd6a5', '#ffadad', '#5e6472', '#8d99ae'],
    ],
    parciales: 'manual',
  },
  {
    carpeta: '2024-11-24-media-maraton-sierra-alta',
    frontmatter: `titulo: Media Maratón Sierra Alta
fecha: 2024-11-24
lugar: Granada
distanciaKm: 21.0975
tiempo: "1:44:30"
dorsal: ./dorsal.jpg
tipo: asfalto`,
    comentario: `Frío de noviembre y la sierra nevada de fondo. Plan: salir conservador y apretar
a partir del km 14. **Salió casi perfecto**: negative split por primera vez.

La cuesta del km 9 me dejó tocado, pero en la bajada recuperé y los últimos 5 km
fueron los mejores que he corrido nunca.`,
    dorsal: { numero: '305', nombre: 'MEDIA MARATÓN SIERRA ALTA', color: '#3d5a80', acento: '#98c1d9' },
    paletas: [
      ['#cfe8ff', '#eef6ff', '#4a6670', '#8fb8c4'],
      ['#b8c0ff', '#e7c6ff', '#3c4f76', '#7d8bb5'],
      ['#a0e7e5', '#fbe7c6', '#386641', '#6a994e'],
    ],
    parciales: 'gpx',
  },
  {
    carpeta: '2025-10-19-maraton-del-puerto',
    frontmatter: `titulo: Maratón del Puerto
fecha: 2025-10-19
lugar: Málaga
distanciaKm: 42.195
tiempo: "3:31:08"
dorsal: ./dorsal.jpg
tipo: asfalto`,
    comentario: `**El maratón.** Cuatro meses de preparación para esto.

Hasta el 30 todo iba según el plan; después llegó el famoso muro y tocó sufrir.
Terminé entero de cabeza y destrozado de piernas. Volveré.

_Sin reloj esta vez: se me olvidó cargarlo. Por eso no hay parciales._`,
    dorsal: { numero: '8126', nombre: 'MARATÓN DEL PUERTO', color: '#2a9d8f', acento: '#e9c46a' },
    paletas: [
      ['#8ecae6', '#e0fbfc', '#219ebc', '#023047'],
      ['#ffb703', '#fb8500', '#5f0f40', '#9a031e'],
      ['#cdb4db', '#ffc8dd', '#264653', '#2a9d8f'],
      ['#bde0fe', '#fefae0', '#606c38', '#283618'],
    ],
    parciales: 'ninguno',
  },
];

const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function svgDorsal({ numero, nombre, color, acento }: Ejemplo['dorsal']): string {
  const agujero = (x: number, y: number) =>
    `<circle cx="${x}" cy="${y}" r="11" fill="#d9d4c7"/><circle cx="${x}" cy="${y}" r="6" fill="#8a8478"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200">
  <defs><pattern id="tela" width="16" height="16" patternUnits="userSpaceOnUse">
    <rect width="16" height="16" fill="${color}"/><path d="M0 16 16 0" stroke="#000" stroke-opacity=".08" stroke-width="3"/></pattern></defs>
  <rect width="1200" height="1200" fill="url(#tela)"/>
  <g transform="rotate(-3 600 600)">
    <rect x="130" y="250" width="940" height="700" rx="26" fill="#000" opacity=".18" transform="translate(10 16)"/>
    <rect x="130" y="250" width="940" height="700" rx="26" fill="#fbfaf6"/>
    <rect x="130" y="250" width="940" height="150" rx="26" fill="${color}"/>
    <rect x="130" y="370" width="940" height="30" fill="${color}"/>
    <text x="600" y="345" font-family="Arial Black, Arial, sans-serif" font-size="${Math.min(54, Math.floor(1500 / nombre.length))}" font-weight="900" fill="#fff" text-anchor="middle" letter-spacing="2">${escapar(nombre)}</text>
    <text x="600" y="690" font-family="Arial Black, Arial, sans-serif" font-size="300" font-weight="900" fill="#1d1d1f" text-anchor="middle">${numero}</text>
    <rect x="130" y="800" width="940" height="150" rx="0" fill="${acento}"/>
    <rect x="130" y="924" width="940" height="26" rx="13" fill="${acento}"/>
    <text x="600" y="890" font-family="Arial, sans-serif" font-size="44" font-weight="700" fill="#1d1d1f" text-anchor="middle" opacity=".75">CARRERA DE EJEMPLO · DATOS FICTICIOS</text>
    ${agujero(175, 295)}${agujero(1025, 295)}${agujero(175, 905)}${agujero(1025, 905)}
  </g>
</svg>`;
}

function svgFoto([cieloA, cieloB, cerca, lejos]: Ejemplo['paletas'][number], semilla: number): string {
  const ancho = 1600;
  const alto = 1067;
  const colina = (base: number, amp: number, fase: number) => {
    let d = `M0 ${alto} L0 ${base}`;
    for (let x = 0; x <= ancho; x += 40) {
      const y = base + Math.sin(x / 260 + fase) * amp + Math.sin(x / 97 + fase * 2) * amp * 0.25;
      d += ` L${x} ${y.toFixed(1)}`;
    }
    return `${d} L${ancho} ${alto} Z`;
  };
  const sol = 250 + ((semilla * 397) % 1100);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}">
  <defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cieloA}"/><stop offset="1" stop-color="${cieloB}"/></linearGradient></defs>
  <rect width="${ancho}" height="${alto}" fill="url(#c)"/>
  <circle cx="${sol}" cy="${260 + (semilla % 3) * 40}" r="90" fill="#fff" opacity=".7"/>
  <path d="${colina(560, 70, semilla)}" fill="${lejos}" opacity=".85"/>
  <path d="${colina(700, 55, semilla + 2)}" fill="${cerca}"/>
  <path d="M${ancho / 2 - 30} 700 L${ancho / 2 + 30} 700 L${ancho / 2 + 420} ${alto} L${ancho / 2 - 420} ${alto} Z" fill="#3a3a3c" opacity=".85"/>
  <path d="M${ancho / 2} 720 L${ancho / 2} ${alto}" stroke="#fff" stroke-width="10" stroke-dasharray="40 40" opacity=".8"/>
  <text x="40" y="${alto - 40}" font-family="Arial, sans-serif" font-size="34" fill="#fff" opacity=".85">Foto de ejemplo ${semilla + 1}</text>
</svg>`;
}

/** GPX sintético de una media maratón: vueltas a un circuito con una cuesta y negative split. */
function gpxMedia(): string {
  const objetivo = parseTiempo('1:44:30')!;
  const distanciaGps = 21240; // el GPS siempre marca algo más que la distancia oficial
  // Ritmo relativo por km (1 = medio): conservador, cuesta en el 9, final rápido.
  const forma = Array.from({ length: 22 }, (_, i) => {
    const km = i + 1;
    let f = 1.02 - km * 0.0018;
    if (km === 9) f += 0.07;
    if (km === 10) f -= 0.03;
    if (km >= 17) f -= 0.025;
    return f;
  });
  // Ajustar para que el tiempo total cuadre con el oficial.
  const bruto = forma.reduce((s, f, i) => s + f * Math.min(1000, distanciaGps - i * 1000), 0);
  const segPorM = objetivo / bruto;
  const centro = { lat: 37.1773, lon: -3.5986 };
  const perimetro = 5310;
  const radio = perimetro / (2 * Math.PI);
  const inicio = Date.UTC(2024, 10, 24, 9, 0, 0);
  const puntos: string[] = [];
  let d = 0;
  let t = 0;
  while (d <= distanciaGps) {
    const km = Math.min(21, Math.floor(d / 1000));
    const theta = (d / perimetro) * 2 * Math.PI;
    const lat = centro.lat + (radio * Math.sin(theta)) / 111195;
    const lon = centro.lon + (radio * Math.cos(theta)) / (111195 * Math.cos((centro.lat * Math.PI) / 180));
    // Cuesta del km 9 (sube ~35 m) y ondulación suave.
    const ele = 690 + Math.sin(theta) * 6 + (d > 8000 && d < 9000 ? ((d - 8000) / 1000) * 35 : d >= 9000 && d < 10000 ? 35 - ((d - 9000) / 1000) * 35 : 0);
    const fc = Math.round(146 + (d / distanciaGps) * 24 + (km === 8 ? 6 : 0) + Math.sin(t / 50) * 2);
    const hora = new Date(inicio + t * 1000).toISOString().replace('.000', '');
    puntos.push(
      `      <trkpt lat="${lat.toFixed(7)}" lon="${lon.toFixed(7)}"><ele>${ele.toFixed(1)}</ele><time>${hora}</time>` +
        `<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${fc}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>`,
    );
    const paso = 3; // un punto cada 3 s
    const vel = 1 / (forma[km] * segPorM); // m/s
    d += vel * paso;
    t += paso;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="mis-carreras (ejemplo sintético)" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
  <metadata><name>Media Maratón Sierra Alta (ficticia)</name></metadata>
  <trk><name>Media Maratón Sierra Alta</name><type>running</type><trkseg>
${puntos.join('\n')}
  </trkseg></trk>
</gpx>
`;
}

/** Parciales manuales del 10K: 47:52 repartidos con un km 6 lento y final rápido. */
function parcialesManuales10k() {
  const ritmos = ['4:51', '4:46', '4:47', '4:49', '4:48', '5:02', '4:50', '4:44', '4:37', '4:38'];
  return { fuente: 'manual', parciales: ritmos.map((r, i) => ({ km: i + 1, distanciaM: 1000, tiempoS: parseTiempo(r)! })) };
}

for (const e of ejemplos) {
  const dir = join(RAIZ, e.carpeta);
  await rm(dir, { recursive: true, force: true });
  await mkdir(join(dir, 'fotos'), { recursive: true });
  await writeFile(join(dir, 'race.md'), `---\n${e.frontmatter}\n---\n${e.comentario}\n`);
  await sharp(Buffer.from(svgDorsal(e.dorsal))).jpeg({ quality: 85 }).toFile(join(dir, 'dorsal.jpg'));
  for (const [i, paleta] of e.paletas.entries()) {
    await sharp(Buffer.from(svgFoto(paleta, i))).jpeg({ quality: 82 }).toFile(join(dir, 'fotos', `${String(i + 1).padStart(2, '0')}.jpg`));
  }
  if (e.parciales === 'gpx') {
    const gpx = gpxMedia();
    await writeFile(join(dir, 'actividad.gpx'), gpx);
    const { parciales, distanciaTotalM } = calcularParciales(leerGpx(gpx));
    const datos = { fuente: 'gpx', distanciaRegistradaKm: Math.round(distanciaTotalM) / 1000, parciales };
    await writeFile(join(dir, 'parciales.json'), JSON.stringify(datos, null, 2) + '\n');
  } else if (e.parciales === 'manual') {
    await writeFile(join(dir, 'parciales.json'), JSON.stringify(parcialesManuales10k(), null, 2) + '\n');
  }
  console.log(`✓ ${e.carpeta}`);
}
