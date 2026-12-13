// Lee un GPX (Garmin, Strava, Coros…) y devuelve sus puntos.
import { XMLParser } from 'fast-xml-parser';
import type { Punto } from './parciales.ts';

const aLista = <T>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);

/** Busca la frecuencia cardiaca en las extensiones (gpxtpx:hr, ns3:hr, hr…). */
function buscarFc(ext: unknown): number | undefined {
  if (ext === null || typeof ext !== 'object') return undefined;
  for (const [clave, valor] of Object.entries(ext)) {
    if (/(^|:)hr$/i.test(clave) && Number.isFinite(Number(valor))) return Number(valor);
    const dentro = buscarFc(valor);
    if (dentro !== undefined) return dentro;
  }
  return undefined;
}

export function leerGpx(xml: string): Punto[] {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: true });
  const doc = parser.parse(xml);
  if (!doc.gpx) throw new Error('El archivo no parece un GPX (no tiene la etiqueta <gpx>).');
  const trkpts = aLista(doc.gpx.trk).flatMap((trk: any) => aLista(trk.trkseg).flatMap((seg: any) => aLista(seg.trkpt)));
  if (trkpts.length === 0) throw new Error('El GPX no tiene puntos de track (<trkpt>).');

  const crudos = trkpts.map((p: any) => ({
    fecha: p.time ? Date.parse(String(p.time)) : NaN,
    lat: Number(p['@lat']),
    lon: Number(p['@lon']),
    ele: p.ele !== undefined ? Number(p.ele) : undefined,
    fc: buscarFc(p.extensions),
  }));
  const conTiempo = crudos.filter((p) => Number.isFinite(p.fecha));
  if (conTiempo.length < 2) throw new Error('El GPX no tiene tiempos en los puntos: no se pueden calcular parciales.');
  const t0 = conTiempo[0].fecha;
  return conTiempo.map(({ fecha, ...resto }) => ({ ...resto, t: (fecha - t0) / 1000 }));
}
