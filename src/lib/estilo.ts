// Colores por tipo de carrera (cesta del globo, cabecera del detalle…).
import type { Carrera } from './carreras.ts';

export const TONOS = { asfalto: '#e4572e', trail: '#4f772d', pista: '#3d5a80' } as const;
export const TONO_DNF = '#8d99ae';

export const tonoDe = (c: Carrera) => (c.datos.estado === 'dnf' ? TONO_DNF : TONOS[c.datos.tipo]);

export const NOMBRE_TIPO = { asfalto: 'Asfalto', trail: 'Trail', pista: 'Pista' } as const;
