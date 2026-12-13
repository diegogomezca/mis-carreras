// Esquema de una carrera. Lo comparten la web (src/content.config.ts) y los scripts.
import { z } from 'astro/zod';
import { esFechaValida, parseTiempo } from './tiempo.ts';

/** Nombre de carpeta: AAAA-MM-DD-nombre-en-minusculas. */
export const RE_CARPETA = /^(\d{4}-\d{2}-\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const TIPOS = ['asfalto', 'trail', 'pista'] as const;
export const ESTADOS = ['terminada', 'dnf'] as const;

/** YAML convierte 2025-12-07 en Date; lo normalizamos a texto "AAAA-MM-DD". */
const fecha = z
  .union([z.date(), z.string()], { error: 'es obligatoria (formato AAAA-MM-DD)' })
  .transform((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v.trim()))
  .refine(esFechaValida, { error: 'debe ser una fecha real con formato AAAA-MM-DD, p. ej. 2025-12-07' });

const tiempo = z
  .string({
    error: (i) =>
      i.input === undefined
        ? 'es obligatorio (formato H:MM:SS o MM:SS)'
        : 'escríbelo entre comillas, p. ej. tiempo: "3:28:15"',
  })
  .refine((t) => parseTiempo(t) !== null, {
    error: (i) => `formato H:MM:SS o MM:SS (recibido "${String(i.input)}")`,
    abort: true,
  })
  .refine((t) => (parseTiempo(t) ?? 0) > 0, { error: 'no puede ser 0' });

/**
 * Crea el esquema del frontmatter. `imagen` es el validador del dorsal:
 * en Astro es `image()` (para optimizarlo); en los scripts basta con un texto.
 */
export function esquemaCarrera<T extends z.ZodType>(imagen: T) {
  return z.object({
    titulo: z.string({ error: 'es obligatorio' }).trim().min(1, { error: 'no puede estar vacío' }),
    fecha,
    lugar: z.string({ error: 'es obligatorio' }).trim().min(1, { error: 'no puede estar vacío' }),
    distanciaKm: z
      .number({ error: 'es obligatoria y debe ser un número, p. ej. 21.0975' })
      .positive({ error: 'debe ser mayor que 0' })
      .max(500, { error: '¿seguro? Más de 500 km' }),
    tiempo,
    dorsal: imagen,
    tipo: z.enum(TIPOS, { error: `debe ser uno de ${TIPOS.join(', ')}` }).default('asfalto'),
    estado: z.enum(ESTADOS, { error: `debe ser uno de ${ESTADOS.join(', ')}` }).default('terminada'),
    enlace: z.url({ error: 'debe ser una URL completa (https://…)' }).optional(),
  });
}

export const esquemaParcial = z.object({
  km: z.number().int().positive(),
  distanciaM: z.number().positive().max(1000.5, { error: 'un parcial no puede pasar de 1000 m' }),
  tiempoS: z.number().positive(),
  desnivelPos: z.number().nonnegative().optional(),
  desnivelNeg: z.number().nonnegative().optional(),
  fcMedia: z.number().positive().optional(),
});

export const esquemaParciales = z
  .object({
    fuente: z.enum(['gpx', 'tcx', 'fit', 'strava', 'manual']),
    distanciaRegistradaKm: z.number().positive().optional(),
    parciales: z.array(esquemaParcial).min(1, { error: 'hace falta al menos uno' }),
  })
  .superRefine((d, ctx) => {
    d.parciales.forEach((p, i) => {
      if (p.km !== i + 1) {
        ctx.addIssue({ code: 'custom', path: ['parciales', i], message: `se esperaba km ${i + 1} y pone ${p.km}` });
      }
      if (i < d.parciales.length - 1 && p.distanciaM < 999) {
        ctx.addIssue({ code: 'custom', path: ['parciales', i], message: `solo el último parcial puede medir menos de 1000 m` });
      }
    });
  });

export type Parcial = z.infer<typeof esquemaParcial>;
export type Parciales = z.infer<typeof esquemaParciales>;

/** Convierte un error de Zod en líneas legibles. */
export function explicarError(error: z.ZodError): string[] {
  return error.issues.map((i) => {
    const ruta = i.path.join('.');
    return ruta ? `${ruta}: ${i.message}` : i.message;
  });
}
