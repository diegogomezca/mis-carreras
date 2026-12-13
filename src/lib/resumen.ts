// Resúmenes por año y marcas personales. Trabaja con datos ya validados.

export interface CarreraBase {
  id: string;
  titulo: string;
  fecha: string; // AAAA-MM-DD
  distanciaKm: number;
  tiempoS: number;
  estado: 'terminada' | 'dnf';
}

export interface ResumenAno {
  ano: number;
  carreras: number;
  km: number;
  mejorRitmo?: { ritmoS: number; id: string; titulo: string };
}

export const CATEGORIAS = [
  { clave: '5K', km: 5 },
  { clave: '10K', km: 10 },
  { clave: 'Media', km: 21.0975 },
  { clave: 'Maratón', km: 42.195 },
] as const;

export type Categoria = (typeof CATEGORIAS)[number]['clave'];

/** Categoría oficial de la distancia (con un 2 % de margen), o undefined. */
export function categoria(distanciaKm: number): Categoria | undefined {
  return CATEGORIAS.find((c) => Math.abs(distanciaKm - c.km) / c.km <= 0.02)?.clave;
}

export function resumenPorAno(carreras: CarreraBase[]): ResumenAno[] {
  const porAno = new Map<number, CarreraBase[]>();
  for (const c of carreras) {
    const ano = Number(c.fecha.slice(0, 4));
    porAno.set(ano, [...(porAno.get(ano) ?? []), c]);
  }
  return [...porAno.entries()]
    .sort(([a], [b]) => b - a)
    .map(([ano, lista]) => {
      const terminadas = lista.filter((c) => c.estado === 'terminada');
      const mejor = terminadas
        .map((c) => ({ ritmoS: c.tiempoS / c.distanciaKm, id: c.id, titulo: c.titulo }))
        .sort((a, b) => a.ritmoS - b.ritmoS)[0];
      return {
        ano,
        carreras: lista.length,
        km: lista.reduce((s, c) => s + c.distanciaKm, 0),
        mejorRitmo: mejor,
      };
    });
}

/**
 * Ids de las carreras que fueron marca personal en su categoría en el momento de correrlas
 * (la primera de cada categoría cuenta como marca).
 */
export function marcasPersonales(carreras: CarreraBase[]): Map<string, Categoria> {
  const marcas = new Map<string, Categoria>();
  const mejor = new Map<Categoria, number>();
  const cronologico = [...carreras].sort((a, b) => a.fecha.localeCompare(b.fecha));
  for (const c of cronologico) {
    const cat = categoria(c.distanciaKm);
    if (!cat || c.estado !== 'terminada') continue;
    const previo = mejor.get(cat);
    if (previo === undefined || c.tiempoS < previo) {
      mejor.set(cat, c.tiempoS);
      marcas.set(c.id, cat);
    }
  }
  return marcas;
}
