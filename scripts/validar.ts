// Comprueba todas las carreras:  npm run validar
import { readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { validarCarpeta } from './lib/validar.ts';

const RAIZ = resolve(import.meta.dirname, '..', 'races');

const carpetas = (await readdir(RAIZ, { withFileTypes: true }))
  .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
  .map((d) => d.name)
  .sort();

let conErrores = 0;
for (const nombre of carpetas) {
  const errores = await validarCarpeta(join(RAIZ, nombre));
  if (errores.length === 0) {
    console.log(`✓ ${nombre}`);
  } else {
    conErrores++;
    console.log(`✗ ${nombre}`);
    for (const e of errores) console.log(`    • ${e}`);
  }
}

if (carpetas.length === 0) console.log('No hay carreras todavía. Añade una con: npm run nueva-carrera');
else if (conErrores) {
  console.log(`\n${conErrores} de ${carpetas.length} carreras tienen errores.`);
  process.exit(1);
} else console.log(`\nTodo bien: ${carpetas.length} carreras.`);
