// Lee un FIT (el formato nativo de Garmin, Coros, Wahoo…) con el SDK oficial de Garmin.
import { Decoder, Stream } from '@garmin/fitsdk';
import type { Punto } from './parciales.ts';

const SEMICIRCULO_A_GRADOS = 180 / 2 ** 31;

export function leerFit(datos: Uint8Array): Punto[] {
  const stream = Stream.fromByteArray(Array.from(datos));
  if (!Decoder.isFIT(stream)) throw new Error('El archivo no parece un FIT (falta la cabecera ".FIT").');
  const decoder = new Decoder(stream);
  const { messages, errors } = decoder.read({ convertDateTimesToDates: true });
  const registros: any[] = messages.recordMesgs ?? [];
  if (registros.length < 2) {
    const detalle = errors.length ? ` (${errors.map((e: Error) => e.message).join('; ')})` : '';
    throw new Error(`El FIT no tiene registros de la actividad${detalle}.`);
  }

  const crudos = registros
    .map((r) => ({
      fecha: r.timestamp instanceof Date ? r.timestamp.getTime() : NaN,
      lat: typeof r.positionLat === 'number' ? r.positionLat * SEMICIRCULO_A_GRADOS : undefined,
      lon: typeof r.positionLong === 'number' ? r.positionLong * SEMICIRCULO_A_GRADOS : undefined,
      ele: r.enhancedAltitude ?? r.altitude,
      distancia: typeof r.distance === 'number' ? r.distance : undefined,
      fc: r.heartRate,
    }))
    .filter((p) => Number.isFinite(p.fecha));

  const conDistancia = crudos.filter((p) => p.distancia !== undefined);
  const usarDistancia = conDistancia.length >= crudos.length * 0.9;
  const puntos = usarDistancia ? conDistancia : crudos.map(({ distancia: _d, ...p }) => p);
  const t0 = puntos[0].fecha;
  return puntos.map(({ fecha, ...resto }) => ({ ...resto, t: (fecha - t0) / 1000 }));
}
