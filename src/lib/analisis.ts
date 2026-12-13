// Análisis km a km a partir de los parciales.
import type { Parcial } from './esquema.ts';

export interface FilaParcial extends Parcial {
  ritmoS: number; // segundos por km, normalizado aunque el parcial sea más corto
  diferenciaS: number; // respecto al ritmo medio de los parciales (+ = más lento)
  esMasRapido: boolean;
  esMasLento: boolean;
  cuenta: boolean; // false si es un último parcial demasiado corto para comparar
}

export interface Analisis {
  filas: FilaParcial[];
  ritmoMedioS: number;
  masRapido: FilaParcial;
  masLento: FilaParcial;
  primeraMitadS: number;
  segundaMitadS: number;
  /** segunda − primera: negativo = negative split. */
  diferenciaMitadesS: number;
  tipoSplit: 'negative' | 'positive' | 'even';
  distanciaM: number;
  tiempoS: number;
  hayDesnivel: boolean;
  hayFc: boolean;
}

/** Un último parcial de menos de esto no compite por km más rápido/lento. */
export const MINIMO_PARCIAL_M = 500;

/** Tiempo acumulado (s) en el metro `objetivo`, interpolando dentro del parcial. */
function tiempoEnDistancia(parciales: Parcial[], objetivo: number): number {
  let d = 0;
  let t = 0;
  for (const p of parciales) {
    if (d + p.distanciaM >= objetivo) {
      return t + p.tiempoS * ((objetivo - d) / p.distanciaM);
    }
    d += p.distanciaM;
    t += p.tiempoS;
  }
  return t;
}

export function analizar(parciales: Parcial[]): Analisis {
  if (parciales.length === 0) throw new Error('analizar: no hay parciales');
  const distanciaM = parciales.reduce((s, p) => s + p.distanciaM, 0);
  const tiempoS = parciales.reduce((s, p) => s + p.tiempoS, 0);
  const ritmoMedioS = tiempoS / (distanciaM / 1000);

  const filas: FilaParcial[] = parciales.map((p, i) => {
    const ritmoS = p.tiempoS / (p.distanciaM / 1000);
    const ultimo = i === parciales.length - 1;
    return {
      ...p,
      ritmoS,
      diferenciaS: ritmoS - ritmoMedioS,
      esMasRapido: false,
      esMasLento: false,
      cuenta: !ultimo || p.distanciaM >= MINIMO_PARCIAL_M || parciales.length === 1,
    };
  });

  const comparables = filas.filter((f) => f.cuenta);
  const masRapido = comparables.reduce((a, b) => (b.ritmoS < a.ritmoS ? b : a));
  const masLento = comparables.reduce((a, b) => (b.ritmoS > a.ritmoS ? b : a));
  masRapido.esMasRapido = true;
  masLento.esMasLento = true;

  const primeraMitadS = tiempoEnDistancia(parciales, distanciaM / 2);
  const segundaMitadS = tiempoS - primeraMitadS;
  const diferenciaMitadesS = segundaMitadS - primeraMitadS;
  // Menos de 0,5 % de diferencia lo consideramos un ritmo constante.
  const umbral = tiempoS * 0.005;
  const tipoSplit = diferenciaMitadesS < -umbral ? 'negative' : diferenciaMitadesS > umbral ? 'positive' : 'even';

  return {
    filas,
    ritmoMedioS,
    masRapido,
    masLento,
    primeraMitadS,
    segundaMitadS,
    diferenciaMitadesS,
    tipoSplit,
    distanciaM,
    tiempoS,
    hayDesnivel: parciales.some((p) => p.desnivelPos !== undefined),
    hayFc: parciales.some((p) => p.fcMedia !== undefined),
  };
}
