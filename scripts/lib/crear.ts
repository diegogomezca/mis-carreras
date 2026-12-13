// Crea la carpeta de una carrera nueva: race.md, dorsal, fotos optimizadas y parciales.
// La usa el asistente `npm run nueva-carrera`, pero no pregunta nada: se puede probar sola.
import { copyFile, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import sharp from 'sharp';
import { z } from 'astro/zod';
import { esquemaCarrera, esquemaParciales, explicarError, type Parciales } from '../../src/lib/esquema.ts';
import { parseTiempo } from '../../src/lib/tiempo.ts';
import { EXTENSIONES, parcialesDesdeArchivo } from './actividad.ts';

export const EXTENSIONES_IMAGEN = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.tif', '.tiff', '.heic', '.heif'];

export interface DatosNuevaCarrera {
  titulo: string;
  fecha: string; // AAAA-MM-DD
  lugar: string;
  distanciaKm: number;
  tiempo: string;
  tipo?: 'asfalto' | 'trail' | 'pista';
  estado?: 'terminada' | 'dnf';
  enlace?: string;
  comentario?: string;
  /** Ruta de la foto del dorsal. */
  dorsal: string;
  /** Carpeta con las fotos extra (opcional). */
  fotos?: string;
  /** Archivo GPX/TCX/FIT (opcional). */
  actividad?: string;
  /** Tiempos de cada km escritos a mano, p. ej. ["4:51", "4:46", …] (si no hay archivo). */
  parcialesManuales?: string[];
}

export interface Resultado {
  carpeta: string;
  fotos: number;
  parciales?: Parciales;
  avisos: string[];
}

/** "Media Maratón de Sevilla 2025!" → "media-maraton-de-sevilla-2025" */
export function slug(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ñ/g, 'n')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

export const nombreCarpeta = (fecha: string, titulo: string) => `${fecha}-${slug(titulo) || 'carrera'}`;

/** Convierte los tiempos escritos a mano en parciales; el último puede ser un tramo corto. */
export function parcialesDesdeTiempos(tiempos: string[], distanciaKm: number): Parciales {
  const enteros = Math.floor(distanciaKm + 1e-9);
  const resto = Math.round((distanciaKm - enteros) * 1000);
  const esperados = resto >= 1 ? [enteros, enteros + 1] : [enteros];
  if (!esperados.includes(tiempos.length)) {
    throw new Error(
      `Has escrito ${tiempos.length} parciales y para ${distanciaKm} km se esperan ` +
        `${esperados.join(' o ')} (uno por km${resto ? `; el último, de ${resto} m, es opcional` : ''}).`,
    );
  }
  const parciales = tiempos.map((t, i) => {
    const s = parseTiempo(t);
    if (s === null || s <= 0) throw new Error(`El parcial ${i + 1} ("${t}") no es un tiempo válido (usa M:SS, p. ej. 4:51).`);
    return { km: i + 1, distanciaM: i < enteros ? 1000 : resto, tiempoS: s };
  });
  return { fuente: 'manual', parciales };
}

async function existe(ruta: string) {
  return stat(ruta).then(() => true, () => false);
}

/** Redimensiona sin agrandar, corrige la orientación y quita los metadatos (incluido el GPS). */
async function optimizarImagen(origen: string, destino: string, ladoMax: number, calidad: number) {
  await sharp(origen)
    .rotate()
    .resize({ width: ladoMax, height: ladoMax, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: calidad, mozjpeg: true })
    .toFile(destino);
}

const comillas = (s: string) => JSON.stringify(s); // una cadena JSON es YAML válido

function frontmatter(d: DatosNuevaCarrera): string {
  const lineas = [
    `titulo: ${comillas(d.titulo)}`,
    `fecha: ${d.fecha}`,
    `lugar: ${comillas(d.lugar)}`,
    `distanciaKm: ${d.distanciaKm}`,
    `tiempo: ${comillas(d.tiempo)}`,
    `dorsal: ./dorsal.jpg`,
    `tipo: ${d.tipo ?? 'asfalto'}`,
  ];
  if (d.estado === 'dnf') lineas.push('estado: dnf');
  if (d.enlace) lineas.push(`enlace: ${d.enlace}`);
  return `---\n${lineas.join('\n')}\n---\n`;
}

export async function crearCarrera(datos: DatosNuevaCarrera, raiz: string): Promise<Resultado> {
  // 1. Validar con el mismo esquema que la web.
  const r = esquemaCarrera(z.string()).safeParse({ ...datos, dorsal: './dorsal.jpg' });
  if (!r.success) throw new Error(`Datos no válidos:\n  • ${explicarError(r.error).join('\n  • ')}`);
  if (!(await existe(datos.dorsal))) throw new Error(`No encuentro la foto del dorsal: ${datos.dorsal}`);
  if (!EXTENSIONES_IMAGEN.includes(extname(datos.dorsal).toLowerCase())) {
    throw new Error(`El dorsal debe ser una imagen (${EXTENSIONES_IMAGEN.join(', ')}).`);
  }
  if (datos.actividad && !(await existe(datos.actividad))) throw new Error(`No encuentro el archivo de actividad: ${datos.actividad}`);

  // Los parciales manuales se comprueban antes de crear nada.
  let parciales: Parciales | undefined = datos.parcialesManuales?.length
    ? parcialesDesdeTiempos(datos.parcialesManuales, datos.distanciaKm)
    : undefined;

  const carpeta = join(raiz, nombreCarpeta(datos.fecha, datos.titulo));
  if (await existe(carpeta)) throw new Error(`Ya existe la carpeta ${carpeta}. Cambia el título o bórrala antes.`);

  const avisos: string[] = [];
  await mkdir(carpeta, { recursive: true });
  try {
    // 2. Dorsal y fotos.
    await optimizarImagen(datos.dorsal, join(carpeta, 'dorsal.jpg'), 2000, 85);

    let fotos = 0;
    if (datos.fotos) {
      const lista = (await readdir(datos.fotos))
        .filter((f) => EXTENSIONES_IMAGEN.includes(extname(f).toLowerCase()))
        .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
      if (lista.length) await mkdir(join(carpeta, 'fotos'));
      for (const f of lista) {
        try {
          await optimizarImagen(join(datos.fotos, f), join(carpeta, 'fotos', `${String(fotos + 1).padStart(2, '0')}.jpg`), 2400, 82);
          fotos++;
        } catch (e) {
          avisos.push(`No he podido convertir la foto ${f}: ${(e as Error).message}`);
        }
      }
      if (lista.length === 0) avisos.push(`La carpeta de fotos ${datos.fotos} no tiene imágenes.`);
    }

    // 3. Actividad → parciales.
    if (datos.actividad) {
      const ext = extname(datos.actividad).toLowerCase();
      if (!(EXTENSIONES as readonly string[]).includes(ext)) {
        avisos.push(`El archivo ${basename(datos.actividad)} no es ${EXTENSIONES.join('/')}; no lo he usado.`);
      } else {
        const copia = join(carpeta, `actividad${ext}`);
        await copyFile(datos.actividad, copia);
        try {
          parciales = await parcialesDesdeArchivo(copia);
        } catch (e) {
          avisos.push(`He copiado ${basename(datos.actividad)} pero no he podido sacar los parciales: ${(e as Error).message}`);
        }
      }
    }
    if (parciales) {
      const p = esquemaParciales.safeParse(parciales);
      if (!p.success) throw new Error(`Parciales no válidos:\n  • ${explicarError(p.error).join('\n  • ')}`);
      await writeFile(join(carpeta, 'parciales.json'), JSON.stringify(parciales, null, 2) + '\n');
    }

    // 4. race.md con el comentario.
    const comentario = datos.comentario?.trim() || '_Escribe aquí cómo te fue: sensaciones, anécdotas, lo que aprendiste._';
    await writeFile(join(carpeta, 'race.md'), `${frontmatter(datos)}${comentario}\n`);

    return { carpeta, fotos, parciales, avisos };
  } catch (e) {
    await rm(carpeta, { recursive: true, force: true }); // no dejar carpetas a medias
    throw e;
  }
}
