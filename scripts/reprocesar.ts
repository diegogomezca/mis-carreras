// Recalcula parciales.json a partir del archivo GPX/TCX/FIT de una carrera.
//
//   npm run reprocesar -- races/2024-11-24-media-maraton-sierra-alta
//   npm run reprocesar -- --todas
//   npm run reprocesar -- <carpeta> --forzar   (sobrescribe también parciales escritos a mano)
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import { EXTENSIONES, parcialesDesdeArchivo } from './lib/actividad.ts';
import { analizar } from '../src/lib/analisis.ts';
import { formatRitmo, formatTiempo } from '../src/lib/tiempo.ts';

const RAIZ = resolve(import.meta.dirname, '..', 'races');
const args = process.argv.slice(2);
const forzar = args.includes('--forzar');
const todas = args.includes('--todas');
const carpetas = args.filter((a) => !a.startsWith('--'));

if (!todas && carpetas.length === 0) {
  console.log('Uso: npm run reprocesar -- races/AAAA-MM-DD-nombre [--forzar]\n     npm run reprocesar -- --todas');
  process.exit(1);
}

const objetivos = todas
  ? (await readdir(RAIZ, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => join(RAIZ, d.name))
  : carpetas.map((c) => resolve(c));

let fallos = 0;
for (const dir of objetivos) {
  const nombre = basename(dir);
  try {
    const archivos = await readdir(dir);
    const actividad = archivos.find((a) => (EXTENSIONES as readonly string[]).includes(extname(a).toLowerCase()));
    if (!actividad) {
      if (!todas) console.log(`· ${nombre}: no hay archivo ${EXTENSIONES.join('/')} en la carpeta.`);
      continue;
    }
    if (archivos.includes('parciales.json') && !forzar) {
      const previo = JSON.parse(await readFile(join(dir, 'parciales.json'), 'utf8'));
      if (previo.fuente === 'manual') {
        console.log(`· ${nombre}: tiene parciales escritos a mano; usa --forzar para sustituirlos.`);
        continue;
      }
    }
    const datos = await parcialesDesdeArchivo(join(dir, actividad));
    await writeFile(join(dir, 'parciales.json'), JSON.stringify(datos, null, 2) + '\n');
    const a = analizar(datos.parciales);
    console.log(
      `✓ ${nombre}: ${datos.parciales.length} parciales desde ${actividad} ` +
        `(${datos.distanciaRegistradaKm} km en ${formatTiempo(a.tiempoS)}, media ${formatRitmo(a.ritmoMedioS)}/km)`,
    );
  } catch (e) {
    fallos++;
    console.error(`✗ ${nombre}: ${(e as Error).message}`);
  }
}
process.exit(fallos ? 1 : 0);
