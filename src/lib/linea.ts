// Coloca los globos dentro de la sección de su año (más reciente arriba).
// Todo en rem. `y` es la altura del ancla (la cuerda que ata el globo a la línea);
// el globo ocupa desde y − ALTO·tamaño hasta y.
import { fraccionDelAno } from './tiempo.ts';

/** Alto del globo completo (vela + cesta) respecto a su ancho. */
export const ALTO_GLOBO = 1.5;
/** En móvil los globos se dibujan algo más pequeños. */
export const ESCALA_MOVIL = 0.8;

/** Ancho del globo según la distancia: 5K ≈ 6,5 rem, maratón ≈ 9,5 rem. */
export function tamanoGlobo(distanciaKm: number): number {
  const t = Math.log(Math.max(distanciaKm, 3) / 5) / Math.log(42.195 / 5);
  return Number((6.5 + 3 * Math.min(1.3, Math.max(0, t))).toFixed(2));
}

/** Pseudoaleatorio estable a partir de un texto (0..1): misma carrera, misma posición. */
export function azar(texto: string): number {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

export interface EntradaLinea {
  id: string;
  fecha: string;
  distanciaKm: number;
}

export interface Posicion {
  id: string;
  tamano: number;
  lado: 'izq' | 'der';
  /** Distancia horizontal desde la línea hasta el globo. */
  x: number;
  xMovil: number;
  y: number;
  yMovil: number;
}

/**
 * Las carreras deben venir del mismo año y ordenadas de la más reciente a la más antigua.
 * Devuelve sus posiciones y el alto que necesita la sección en escritorio y en móvil.
 */
export function colocar(carreras: EntradaLinea[]): { posiciones: Posicion[]; alto: number; altoMovil: number } {
  const altoBase = Math.max(22, carreras.length * 8);
  const posiciones: Posicion[] = [];
  carreras.forEach((c, i) => {
    const tamano = tamanoGlobo(c.distanciaKm);
    const altura = tamano * ALTO_GLOBO;
    const ideal = (1 - fraccionDelAno(c.fecha)) * altoBase + altura;
    const anterior = posiciones[i - 1];
    const mismoLado = posiciones[i - 2];
    let y = Math.max(ideal, altura + 1);
    if (anterior) y = Math.max(y, anterior.y + 3.5);
    if (mismoLado) y = Math.max(y, mismoLado.y + altura + 1.5);

    const alturaMovil = altura * ESCALA_MOVIL;
    let yMovil = alturaMovil + 1;
    if (anterior) yMovil = Math.max(yMovil, anterior.yMovil + alturaMovil + 1.25);

    const r = azar(c.id);
    posiciones.push({
      id: c.id,
      tamano,
      lado: i % 2 === 0 ? 'der' : 'izq',
      x: Number((3 + r * 5).toFixed(2)),
      xMovil: Number((2 + r * Math.max(0, 14 - tamano * ESCALA_MOVIL)).toFixed(2)),
      y: Number(y.toFixed(2)),
      yMovil: Number(yMovil.toFixed(2)),
    });
  });
  const ultimo = posiciones[posiciones.length - 1];
  return {
    posiciones,
    alto: Number(Math.max(altoBase, (ultimo?.y ?? 0) + 2.5).toFixed(2)),
    altoMovil: Number(((ultimo?.yMovil ?? 0) + 2.5).toFixed(2)),
  };
}
