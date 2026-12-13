import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { esquemaCarrera } from './lib/esquema.ts';

// Cada carrera es una carpeta races/AAAA-MM-DD-nombre/ con su race.md.
// El id (y la URL) es el nombre de la carpeta.
const carreras = defineCollection({
  loader: glob({
    base: './races',
    pattern: '*/race.md',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: ({ image }) => esquemaCarrera(image()),
});

export const collections = { carreras };
