// Acceso a las carreras desde las páginas: une race.md, fotos y parciales.
import { getCollection, type CollectionEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { RE_CARPETA, esquemaParciales, explicarError, type Parciales } from './esquema.ts';
import { parseTiempo } from './tiempo.ts';
import { marcasPersonales, resumenPorAno, type Categoria, type ResumenAno } from './resumen.ts';

const fotosPorRuta = import.meta.glob<{ default: ImageMetadata }>(
  '/races/*/fotos/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}',
  { eager: true },
);
const parcialesPorRuta = import.meta.glob<unknown>('/races/*/parciales.json', { eager: true, import: 'default' });

export interface Carrera {
  id: string;
  entrada: CollectionEntry<'carreras'>;
  datos: CollectionEntry<'carreras'>['data'];
  ano: number;
  tiempoS: number;
  ritmoS: number;
  fotos: ImageMetadata[];
  parciales?: Parciales;
  marca?: Categoria;
}

let cache: Carrera[] | undefined;

/** Todas las carreras, de la más reciente a la más antigua. Lanza errores claros si algo no cuadra. */
export async function obtenerCarreras(): Promise<Carrera[]> {
  if (cache) return cache;
  const entradas = await getCollection('carreras');
  const errores: string[] = [];

  const carreras = entradas.map((entrada): Carrera => {
    const id = entrada.id;
    const datos = entrada.data;
    const m = RE_CARPETA.exec(id);
    if (!m) {
      errores.push(`races/${id}: el nombre de la carpeta debe ser AAAA-MM-DD-nombre-en-minusculas (sin tildes ni espacios)`);
    } else if (m[1] !== datos.fecha) {
      errores.push(`races/${id}: la carpeta empieza por ${m[1]} pero la fecha del race.md es ${datos.fecha}`);
    }

    const fotos = Object.entries(fotosPorRuta)
      .filter(([ruta]) => ruta.startsWith(`/races/${id}/fotos/`))
      .sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }))
      .map(([, mod]) => mod.default);

    let parciales: Parciales | undefined;
    const crudo = parcialesPorRuta[`/races/${id}/parciales.json`];
    if (crudo !== undefined) {
      const r = esquemaParciales.safeParse(crudo);
      if (r.success) parciales = r.data;
      else errores.push(...explicarError(r.error).map((e) => `races/${id}/parciales.json → ${e}`));
    }

    const tiempoS = parseTiempo(datos.tiempo)!;
    return { id, entrada, datos, ano: Number(datos.fecha.slice(0, 4)), tiempoS, ritmoS: tiempoS / datos.distanciaKm, fotos, parciales };
  });

  if (errores.length) {
    throw new Error(`Hay errores en las carreras:\n  • ${errores.join('\n  • ')}`);
  }

  const marcas = marcasPersonales(carreras.map(base));
  for (const c of carreras) c.marca = marcas.get(c.id);

  cache = carreras.sort((a, b) => b.datos.fecha.localeCompare(a.datos.fecha) || a.id.localeCompare(b.id));
  return cache;
}

function base(c: Carrera) {
  return { id: c.id, titulo: c.datos.titulo, fecha: c.datos.fecha, distanciaKm: c.datos.distanciaKm, tiempoS: c.tiempoS, estado: c.datos.estado };
}

export async function obtenerAnos(): Promise<Array<ResumenAno & { lista: Carrera[] }>> {
  const carreras = await obtenerCarreras();
  return resumenPorAno(carreras.map(base)).map((r) => ({ ...r, lista: carreras.filter((c) => c.ano === r.ano) }));
}

/** Prefija una ruta interna con la base del sitio (para GitHub Pages en subcarpeta). */
export function url(ruta: string): string {
  const baseUrl = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${baseUrl}/${ruta.replace(/^\//, '')}`;
}

export const urlCarrera = (id: string) => url(`carreras/${id}/`);
