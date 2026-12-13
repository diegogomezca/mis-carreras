// Elige el lector según la extensión del archivo y calcula los parciales.
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import type { Parciales } from '../../src/lib/esquema.ts';
import { leerFit } from './fit.ts';
import { leerGpx } from './gpx.ts';
import { leerTcx } from './tcx.ts';
import { calcularParciales, type Punto } from './parciales.ts';

export const EXTENSIONES = ['.gpx', '.tcx', '.fit'] as const;

export async function leerActividad(ruta: string): Promise<{ fuente: 'gpx' | 'tcx' | 'fit'; puntos: Punto[] }> {
  const ext = extname(ruta).toLowerCase();
  if (ext === '.gpx') return { fuente: 'gpx', puntos: leerGpx(await readFile(ruta, 'utf8')) };
  if (ext === '.tcx') return { fuente: 'tcx', puntos: leerTcx(await readFile(ruta, 'utf8')) };
  if (ext === '.fit') return { fuente: 'fit', puntos: leerFit(new Uint8Array(await readFile(ruta))) };
  throw new Error(`Formato no soportado: "${ext}". Usa un archivo ${EXTENSIONES.join(', ')}.`);
}

/** Lee el archivo y devuelve el contenido de parciales.json. */
export async function parcialesDesdeArchivo(ruta: string): Promise<Parciales> {
  const { fuente, puntos } = await leerActividad(ruta);
  const { parciales, distanciaTotalM } = calcularParciales(puntos);
  return { fuente, distanciaRegistradaKm: Math.round(distanciaTotalM) / 1000, parciales };
}
