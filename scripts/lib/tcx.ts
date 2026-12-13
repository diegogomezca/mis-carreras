// Lee un TCX (Garmin Training Center) y devuelve sus puntos.
import { XMLParser } from 'fast-xml-parser';
import type { Punto } from './parciales.ts';

const aLista = <T>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const numero = (x: unknown) => (x === undefined || x === '' ? undefined : Number(x));

export function leerTcx(xml: string): Punto[] {
  const parser = new XMLParser({ ignoreAttributes: true, removeNSPrefix: true, parseTagValue: true });
  const doc = parser.parse(xml);
  const raiz = doc.TrainingCenterDatabase;
  if (!raiz) throw new Error('El archivo no parece un TCX (no tiene <TrainingCenterDatabase>).');
  const actividades = aLista(raiz.Activities?.Activity);
  if (actividades.length === 0) throw new Error('El TCX no contiene ninguna actividad.');
  const trackpoints = actividades
    .flatMap((a: any) => aLista(a.Lap))
    .flatMap((lap: any) => aLista(lap.Track))
    .flatMap((t: any) => aLista(t.Trackpoint));

  const crudos = trackpoints
    .map((p: any) => ({
      fecha: p.Time ? Date.parse(String(p.Time)) : NaN,
      lat: numero(p.Position?.LatitudeDegrees),
      lon: numero(p.Position?.LongitudeDegrees),
      ele: numero(p.AltitudeMeters),
      distancia: numero(p.DistanceMeters),
      fc: numero(p.HeartRateBpm?.Value),
    }))
    .filter((p) => Number.isFinite(p.fecha));
  if (crudos.length < 2) throw new Error('El TCX no tiene puntos con tiempo: no se pueden calcular parciales.');

  // Si casi todos los puntos traen la distancia del reloj, usamos esa (es más fiable que el GPS).
  const conDistancia = crudos.filter((p) => p.distancia !== undefined);
  const usarDistancia = conDistancia.length >= crudos.length * 0.9;
  const puntos = usarDistancia ? conDistancia : crudos.map(({ distancia: _d, ...p }) => p);
  const t0 = puntos[0].fecha;
  return puntos.map(({ fecha, ...resto }) => ({ ...resto, t: (fecha - t0) / 1000 }));
}
