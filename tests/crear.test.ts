import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { crearCarrera, parcialesDesdeTiempos, slug } from '../scripts/lib/crear.ts';
import { validarCarpeta } from '../scripts/lib/validar.ts';

let tmp: string;
let raiz: string;
let dorsal: string;
let fotos: string;

beforeAll(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'mis-carreras-'));
  raiz = join(tmp, 'races');
  await mkdir(raiz);
  dorsal = join(tmp, 'dorsal.png');
  // Imagen grande con metadatos de GPS: el script debe reducirla y quitárselos.
  await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#e4572e' } })
    .png()
    .withExif({ IFD0: { Copyright: 'yo' }, IFD3: { GPSLatitudeRef: 'N' } })
    .toFile(dorsal);
  fotos = join(tmp, 'fotos');
  await mkdir(fotos);
  for (const n of ['b.jpg', 'a.jpg', 'notas.txt']) {
    if (n.endsWith('.txt')) await writeFile(join(fotos, n), 'no soy una foto');
    else await sharp({ create: { width: 800, height: 600, channels: 3, background: '#2a9d8f' } }).jpeg().toFile(join(fotos, n));
  }
});
afterAll(() => rm(tmp, { recursive: true, force: true }));

const base = {
  titulo: 'Media Maratón de Ñandú',
  fecha: '2026-03-01',
  lugar: 'Sevilla',
  distanciaKm: 3.2,
  tiempo: '15:20',
};

describe('slug', () => {
  it('quita tildes, eñes y símbolos', () => {
    expect(slug('Media Maratón de Ñandú 2026!')).toBe('media-maraton-de-nandu-2026');
    expect(slug('  10K   «Ribera»  ')).toBe('10k-ribera');
  });
});

describe('parciales a mano', () => {
  it('acepta un último tramo corto opcional', () => {
    expect(parcialesDesdeTiempos(['5:00', '4:50', '4:40', '1:00'], 3.2).parciales.at(-1)).toEqual({ km: 4, distanciaM: 200, tiempoS: 60 });
    expect(parcialesDesdeTiempos(['5:00', '4:50', '4:40'], 3.2).parciales).toHaveLength(3);
  });
  it('explica qué falla', () => {
    expect(() => parcialesDesdeTiempos(['5:00'], 3.2)).toThrow(/se esperan 3 o 4/);
    expect(() => parcialesDesdeTiempos(['5:00', 'x', '4:00'], 3.2)).toThrow(/parcial 2/);
  });
});

describe('crearCarrera', () => {
  it('crea la carpeta completa y válida', async () => {
    const r = await crearCarrera(
      { ...base, dorsal, fotos, parcialesManuales: ['5:00', '4:50', '4:40', '0:50'], comentario: '¡Qué **día**!' },
      raiz,
    );
    expect(r.carpeta.endsWith('2026-03-01-media-maraton-de-nandu')).toBe(true);
    expect(r.fotos).toBe(2);
    expect(await readdir(join(r.carpeta, 'fotos'))).toEqual(['01.jpg', '02.jpg']);

    const md = await readFile(join(r.carpeta, 'race.md'), 'utf8');
    expect(md).toContain('titulo: "Media Maratón de Ñandú"');
    expect(md).toContain('tiempo: "15:20"');
    expect(md.trim().endsWith('¡Qué **día**!')).toBe(true);

    const meta = await sharp(join(r.carpeta, 'dorsal.jpg')).metadata();
    expect(Math.max(meta.width!, meta.height!)).toBe(2000);
    expect(meta.exif).toBeUndefined();

    expect(await validarCarpeta(r.carpeta)).toEqual([]);
  });

  it('no sobrescribe una carrera existente', async () => {
    await expect(crearCarrera({ ...base, dorsal }, raiz)).rejects.toThrow(/Ya existe/);
  });

  it('rechaza datos no válidos sin crear nada', async () => {
    await expect(crearCarrera({ ...base, titulo: 'Otra', tiempo: '15 min', dorsal }, raiz)).rejects.toThrow(
      /tiempo: formato H:MM:SS/,
    );
    expect(await readdir(raiz)).toHaveLength(1);
  });

  it('calcula los parciales desde un GPX', async () => {
    const gpx = join(import.meta.dirname, '..', 'races', '2024-11-24-media-maraton-sierra-alta', 'actividad.gpx');
    const r = await crearCarrera({ ...base, titulo: 'Con GPX', distanciaKm: 21.0975, tiempo: '1:44:30', dorsal, actividad: gpx }, raiz);
    expect(r.parciales?.fuente).toBe('gpx');
    expect(r.parciales?.parciales).toHaveLength(22);
    expect((await readdir(r.carpeta)).sort()).toEqual(['actividad.gpx', 'dorsal.jpg', 'parciales.json', 'race.md']);
  });
});

describe('validarCarpeta', () => {
  it('encuentra los errores típicos', async () => {
    const mala = join(raiz, '2026-03-02-mala');
    await mkdir(mala);
    await writeFile(join(mala, 'race.md'), '---\ntitulo: Mala\nfecha: 2026-03-05\nlugar: X\ndistanciaKm: 10\ntiempo: 2872\ndorsal: ./dorsal.jpg\n---\n');
    await writeFile(join(mala, 'parciales.json'), '{ "fuente": "manual", "parciales": [] ');
    const errores = await validarCarpeta(mala);
    expect(errores.join('\n')).toMatch(/tiempo: escríbelo entre comillas/);
    expect(errores.join('\n')).toMatch(/no encuentro la imagen/i);
    expect(errores.join('\n')).toMatch(/la carpeta empieza por 2026-03-02/);
    expect(errores.join('\n')).toMatch(/parciales.json no es un JSON válido/);
  });
});
