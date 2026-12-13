// Calcula parciales de 1 km a partir de los puntos de una actividad (GPX, TCX o FIT).
import type { Parcial } from '../../src/lib/esquema.ts';

export interface Punto {
  /** Segundos desde el inicio de la actividad. */
  t: number;
  lat?: number;
  lon?: number;
  /** Distancia acumulada en metros si el archivo la trae (TCX/FIT); si no, se calcula con lat/lon. */
  distancia?: number;
  ele?: number;
  fc?: number;
}

const RADIO_TIERRA = 6371008.8;
const rad = (g: number) => (g * Math.PI) / 180;

export function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * RADIO_TIERRA * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Rellena la distancia acumulada de cada punto (usando la del reloj si existe). */
export function distanciasAcumuladas(puntos: Punto[]): number[] {
  const usarReloj = puntos.length > 0 && puntos.every((p) => p.distancia !== undefined);
  if (usarReloj) return puntos.map((p) => p.distancia!);
  const d: number[] = [];
  let acc = 0;
  puntos.forEach((p, i) => {
    const prev = puntos[i - 1];
    if (prev && p.lat !== undefined && p.lon !== undefined && prev.lat !== undefined && prev.lon !== undefined) {
      acc += haversine(prev.lat, prev.lon, p.lat, p.lon);
    }
    d.push(acc);
  });
  return d;
}

/** Media móvil para quitar ruido a la altitud del GPS. */
function suavizar(valores: number[], ventana = 5): number[] {
  const mitad = Math.floor(ventana / 2);
  return valores.map((_, i) => {
    const desde = Math.max(0, i - mitad);
    const hasta = Math.min(valores.length, i + mitad + 1);
    let s = 0;
    for (let j = desde; j < hasta; j++) s += valores[j];
    return s / (hasta - desde);
  });
}

const redondear = (n: number, dec = 1) => Math.round(n * 10 ** dec) / 10 ** dec;

/**
 * Divide la actividad en parciales de 1 km interpolando el instante exacto de cada km.
 * Un resto final de menos de 50 m se descarta (suele ser ruido al parar el reloj).
 */
export function calcularParciales(puntos: Punto[]): { parciales: Parcial[]; distanciaTotalM: number } {
  const validos = puntos.filter((p) => Number.isFinite(p.t)).sort((a, b) => a.t - b.t);
  if (validos.length < 2) throw new Error('La actividad no tiene suficientes puntos con tiempo.');
  const dist = distanciasAcumuladas(validos);
  const total = dist[dist.length - 1];
  if (total < 100) throw new Error('La actividad no tiene distancia (¿faltan coordenadas?).');

  const hayEle = validos.some((p) => p.ele !== undefined);
  const ele = hayEle ? suavizar(validos.map((p, i) => p.ele ?? validos[i - 1]?.ele ?? 0)) : [];
  const hayFc = validos.some((p) => p.fc !== undefined);

  /** Interpola tiempo (y altitud) en el metro `d`. */
  const en = (d: number) => {
    let i = dist.findIndex((x) => x >= d);
    if (i <= 0) i = Math.max(1, i === -1 ? dist.length - 1 : 1);
    const d0 = dist[i - 1];
    const d1 = dist[i];
    const f = d1 > d0 ? Math.min(1, Math.max(0, (d - d0) / (d1 - d0))) : 0;
    const t = validos[i - 1].t + f * (validos[i].t - validos[i - 1].t);
    const e = hayEle ? ele[i - 1] + f * (ele[i] - ele[i - 1]) : 0;
    return { t, e, i };
  };

  const parciales: Parcial[] = [];
  const inicio = { t: validos[0].t, e: hayEle ? ele[0] : 0, i: 0 };
  let anterior = inicio;
  let desde = 0;
  for (let km = 1; desde < total; km++) {
    const hasta = Math.min(km * 1000, total);
    const tramo = hasta - desde;
    if (tramo < 50 && km > 1) break;
    const fin = hasta === total ? { t: validos[validos.length - 1].t, e: hayEle ? ele[ele.length - 1] : 0, i: validos.length } : en(hasta);

    const p: Parcial = { km, distanciaM: redondear(tramo), tiempoS: redondear(fin.t - anterior.t) };
    if (hayEle) {
      // Subida y bajada acumuladas dentro del tramo.
      let sube = 0;
      let baja = 0;
      let prev = anterior.e;
      for (let j = anterior.i; j < fin.i && j < ele.length; j++) {
        if (dist[j] <= desde || dist[j] >= hasta) continue;
        const delta = ele[j] - prev;
        if (delta > 0) sube += delta;
        else baja -= delta;
        prev = ele[j];
      }
      const delta = fin.e - prev;
      if (delta > 0) sube += delta;
      else baja -= delta;
      p.desnivelPos = Math.round(sube);
      p.desnivelNeg = Math.round(baja);
    }
    if (hayFc) {
      const fcs = validos.slice(anterior.i, fin.i).map((x) => x.fc).filter((x): x is number => x !== undefined);
      if (fcs.length) p.fcMedia = Math.round(fcs.reduce((s, x) => s + x, 0) / fcs.length);
    }
    parciales.push(p);
    anterior = fin;
    desde = hasta;
  }
  return { parciales, distanciaTotalM: total };
}
