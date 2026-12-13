// Comprueba una carpeta de carrera sin arrancar Astro (lo usan `npm run validar` y el alta).
import { readFile, readdir, stat } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { parseDocument } from 'yaml';
import { z } from 'astro/zod';
import { RE_CARPETA, esquemaCarrera, esquemaParciales, explicarError } from '../../src/lib/esquema.ts';
/** Formatos que la web sabe optimizar (el alta convierte el resto a JPEG). */
const EXTENSIONES_WEB = ['.jpg', '.jpeg', '.png', '.webp', '.avif'];

const existe = (ruta: string) => stat(ruta).then(() => true, () => false);

/** Lee el frontmatter igual que Astro (YAML 1.2 "core" con fechas). */
export function leerFrontmatter(texto: string): unknown {
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(texto);
  if (!m) throw new Error('race.md debe empezar con el bloque de datos entre dos líneas "---"');
  const doc = parseDocument(m[1], { customTags: ['timestamp'], merge: true, schema: 'core' });
  if (doc.errors.length) throw new Error(`el bloque de datos no es YAML válido: ${doc.errors[0].message.split('\n')[0]}`);
  return doc.toJS();
}

/** Devuelve la lista de errores de una carpeta (vacía si todo está bien). */
export async function validarCarpeta(dir: string): Promise<string[]> {
  const errores: string[] = [];
  const nombre = basename(dir);

  const m = RE_CARPETA.exec(nombre);
  if (!m) errores.push('el nombre de la carpeta debe ser AAAA-MM-DD-nombre-en-minusculas (sin tildes ni espacios)');

  const rutaMd = join(dir, 'race.md');
  if (!(await existe(rutaMd))) {
    errores.push('falta el archivo race.md');
    return errores;
  }

  let datos: unknown;
  try {
    datos = leerFrontmatter(await readFile(rutaMd, 'utf8'));
  } catch (e) {
    errores.push((e as Error).message);
    return errores;
  }

  const r = esquemaCarrera(z.string({ error: 'es obligatorio (ruta a la foto, p. ej. ./dorsal.jpg)' })).safeParse(datos);
  if (!r.success) errores.push(...explicarError(r.error));

  // La fecha se comprueba aunque falle otro campo.
  const fecha = (datos as { fecha?: unknown })?.fecha;
  const textoFecha = fecha instanceof Date ? fecha.toISOString().slice(0, 10) : typeof fecha === 'string' ? fecha.trim() : undefined;
  if (m && textoFecha && m[1] !== textoFecha) {
    errores.push(`la carpeta empieza por ${m[1]} pero la fecha del race.md es ${textoFecha}`);
  }

  const dorsal = (datos as { dorsal?: unknown })?.dorsal;
  if (typeof dorsal === 'string') {
    if (!(await existe(join(dir, dorsal)))) errores.push(`dorsal: no encuentro la imagen ${dorsal}`);
    else if (!EXTENSIONES_WEB.includes(extname(dorsal).toLowerCase())) errores.push(`dorsal: ${dorsal} no es una imagen que la web pueda usar (${EXTENSIONES_WEB.join(', ')})`);
  }

  const rutaParciales = join(dir, 'parciales.json');
  if (await existe(rutaParciales)) {
    let json: unknown;
    try {
      json = JSON.parse(await readFile(rutaParciales, 'utf8'));
    } catch (e) {
      errores.push(`parciales.json no es un JSON válido (${(e as Error).message})`);
    }
    if (json !== undefined) {
      const p = esquemaParciales.safeParse(json);
      if (!p.success) errores.push(...explicarError(p.error).map((e) => `parciales.json → ${e}`));
    }
  }

  const rutaFotos = join(dir, 'fotos');
  if (await existe(rutaFotos)) {
    const raras = (await readdir(rutaFotos)).filter((f) => !EXTENSIONES_WEB.includes(extname(f).toLowerCase()) && !f.startsWith('.'));
    if (raras.length) errores.push(`fotos/: hay archivos que la web no usará (solo ${EXTENSIONES_WEB.join(', ')}): ${raras.join(', ')}`);
  }
  return errores;
}
