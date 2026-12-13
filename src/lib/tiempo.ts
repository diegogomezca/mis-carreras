// Utilidades de tiempo y ritmo. Sin dependencias: las usan la web y los scripts.

const RE_TIEMPO = /^(?:(\d+):)?([0-5]?\d):([0-5]\d)(?:[.,](\d+))?$/;

/** Convierte "H:MM:SS", "MM:SS" o "H:MM:SS.s" en segundos. Devuelve null si el formato no es válido. */
export function parseTiempo(texto: string): number | null {
  const m = RE_TIEMPO.exec(texto.trim());
  if (!m) return null;
  const [, h, min, s, dec] = m;
  if (h !== undefined && min.length !== 2) return null; // "1:5:00" no; "1:05:00" sí
  const decimales = dec ? Number(`0.${dec}`) : 0;
  return Number(h ?? 0) * 3600 + Number(min) * 60 + Number(s) + decimales;
}

const dos = (n: number) => String(n).padStart(2, '0');

/** 12495 → "3:28:15"; 2872 → "47:52". */
export function formatTiempo(segundos: number): string {
  const total = Math.round(segundos);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${dos(m)}:${dos(s)}` : `${m}:${dos(s)}`;
}

/** Segundos por km → "4:56". */
export function formatRitmo(segundosPorKm: number): string {
  let total = Math.round(segundosPorKm);
  const m = Math.floor(total / 60);
  total -= m * 60;
  return `${m}:${dos(total)}`;
}

/** Diferencia con signo: -7 → "−0:07", 12 → "+0:12". */
export function formatDiferencia(segundos: number): string {
  const r = Math.round(segundos);
  const signo = r < 0 ? '−' : r > 0 ? '+' : '±';
  return `${signo}${formatRitmo(Math.abs(r))}`;
}

/** Ritmo medio en segundos por km. */
export function ritmo(segundos: number, km: number): number {
  return segundos / km;
}

/** 42.195 → "42,195"; 21.0975 → "21,0975"; 10 → "10". */
export function formatKm(km: number, decimales = 4): string {
  return Number(km.toFixed(decimales)).toLocaleString('es-ES', { maximumFractionDigits: decimales });
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** "2025-12-07" → "7 dic 2025" (corta) o "7 de diciembre de 2025" (larga). */
export function formatFecha(iso: string, estilo: 'corta' | 'larga' | 'sin-ano' = 'corta'): string {
  const [a, m, d] = iso.split('-').map(Number);
  if (estilo === 'larga') return `${d} de ${MESES_LARGOS[m - 1]} de ${a}`;
  if (estilo === 'sin-ano') return `${d} ${MESES[m - 1]}`;
  return `${d} ${MESES[m - 1]} ${a}`;
}

/** Fracción del año transcurrida (0 = 1 ene, ~1 = 31 dic). */
export function fraccionDelAno(iso: string): number {
  const [a, m, d] = iso.split('-').map(Number);
  const inicio = Date.UTC(a, 0, 1);
  const fin = Date.UTC(a + 1, 0, 1);
  return (Date.UTC(a, m - 1, d) - inicio) / (fin - inicio);
}

/** Comprueba que "AAAA-MM-DD" es una fecha real (no 2025-02-30). */
export function esFechaValida(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [a, m, d] = iso.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}
