// Asistente para añadir una carrera:  npm run nueva-carrera
import { resolve } from 'node:path';
import * as p from '@clack/prompts';
import { crearCarrera, nombreCarpeta, type DatosNuevaCarrera } from './lib/crear.ts';
import { validarCarpeta } from './lib/validar.ts';
import { analizar } from '../src/lib/analisis.ts';
import { esFechaValida, formatDiferencia, formatRitmo, formatTiempo, parseTiempo } from '../src/lib/tiempo.ts';

const RAIZ = resolve(import.meta.dirname, '..', 'races');

/** Termina con un mensaje si el usuario pulsa Ctrl+C / Esc. */
function o<T>(valor: T): Exclude<T, symbol> {
  if (p.isCancel(valor)) {
    p.cancel('Cancelado. No se ha creado nada.');
    process.exit(0);
  }
  return valor as Exclude<T, symbol>;
}

/** Quita las comillas que añade Windows al pegar o arrastrar una ruta. */
const limpiarRuta = (s: string) => s.trim().replace(/^["'&\s]+|["'\s]+$/g, '');
const hoy = new Date().toISOString().slice(0, 10);
const obligatorio = (v: string | undefined) => (!v?.trim() ? 'Este campo es obligatorio' : undefined);

p.intro(' Nueva carrera ');

const titulo = o(await p.text({ message: 'Título de la carrera', placeholder: 'Media Maratón de Sevilla', validate: obligatorio }));
const fecha = o(
  await p.text({
    message: 'Fecha (AAAA-MM-DD)',
    placeholder: hoy,
    defaultValue: hoy,
    validate: (v) => (v && !esFechaValida(v.trim()) ? 'Usa el formato AAAA-MM-DD con una fecha real, p. ej. 2025-12-07' : undefined),
  }),
).trim();
const lugar = o(await p.text({ message: 'Lugar', placeholder: 'Sevilla', validate: obligatorio }));

const preset = o(
  await p.select({
    message: 'Distancia',
    options: [
      { value: 5, label: '5K' },
      { value: 10, label: '10K' },
      { value: 21.0975, label: 'Media maratón', hint: '21,0975 km' },
      { value: 42.195, label: 'Maratón', hint: '42,195 km' },
      { value: 0, label: 'Otra' },
    ],
  }),
);
const distanciaKm =
  preset ||
  Number(
    o(
      await p.text({
        message: 'Distancia en km',
        placeholder: '15,5',
        validate: (v) => {
          const n = Number((v ?? '').replace(',', '.'));
          return Number.isFinite(n) && n > 0 && n <= 500 ? undefined : 'Escribe un número de km, p. ej. 15,5';
        },
      }),
    ).replace(',', '.'),
  );

const tiempo = o(
  await p.text({
    message: 'Tiempo final (H:MM:SS o MM:SS)',
    placeholder: '1:44:30',
    validate: (v) => (parseTiempo(v ?? '') ? undefined : 'Formato H:MM:SS o MM:SS, p. ej. 1:44:30 o 47:52'),
  }),
).trim();
p.log.info(`Ritmo medio: ${formatRitmo(parseTiempo(tiempo)! / distanciaKm)} /km`);

const tipo = o(
  await p.select({
    message: 'Tipo',
    options: [
      { value: 'asfalto' as const, label: 'Asfalto' },
      { value: 'trail' as const, label: 'Trail' },
      { value: 'pista' as const, label: 'Pista' },
    ],
  }),
);
const terminada = o(await p.confirm({ message: '¿La terminaste?', initialValue: true }));

const dorsal = limpiarRuta(
  o(await p.text({ message: 'Foto del dorsal (arrastra el archivo aquí o pega su ruta)', validate: obligatorio })),
);
const fotos = limpiarRuta(
  o(await p.text({ message: 'Carpeta con más fotos (opcional, Intro para saltar)', defaultValue: '', placeholder: '' })),
);

const origen = o(
  await p.select({
    message: 'Parciales km a km',
    options: [
      { value: 'archivo', label: 'Desde un archivo GPX, TCX o FIT', hint: 'exportado de Garmin, Strava…' },
      { value: 'manual', label: 'Escribirlos a mano' },
      { value: 'ninguno', label: 'Sin parciales' },
    ],
  }),
);
let actividad: string | undefined;
let parcialesManuales: string[] | undefined;
if (origen === 'archivo') {
  actividad = limpiarRuta(o(await p.text({ message: 'Archivo GPX, TCX o FIT', validate: obligatorio })));
} else if (origen === 'manual') {
  const kms = Math.ceil(distanciaKm - 1e-9);
  const texto = o(
    await p.text({
      message: `Tiempo de cada km separado por espacios (${kms} valores; el último tramo corto es opcional)`,
      placeholder: '4:51 4:46 4:47 …',
      validate: obligatorio,
    }),
  );
  parcialesManuales = texto.split(/[\s,;]+/).filter(Boolean);
}

const enlace = o(await p.text({ message: 'Enlace a Strava o a la clasificación (opcional)', defaultValue: '' })).trim();
const comentario = o(
  await p.text({ message: 'Un comentario rápido (opcional; luego puedes escribir más en race.md)', defaultValue: '' }),
);

const datos: DatosNuevaCarrera = {
  titulo: titulo.trim(),
  fecha,
  lugar: lugar.trim(),
  distanciaKm,
  tiempo,
  tipo,
  estado: terminada ? 'terminada' : 'dnf',
  dorsal,
  fotos: fotos || undefined,
  actividad,
  parcialesManuales,
  enlace: enlace || undefined,
  comentario,
};

const s = p.spinner();
s.start(`Creando races/${nombreCarpeta(fecha, datos.titulo)} y optimizando las fotos`);
try {
  const r = await crearCarrera(datos, RAIZ);
  s.stop(`Carpeta creada: races/${nombreCarpeta(fecha, datos.titulo)}`);
  for (const aviso of r.avisos) p.log.warn(aviso);

  const errores = await validarCarpeta(r.carpeta);
  if (errores.length) p.log.error(`Revisa la carrera:\n${errores.map((e) => `• ${e}`).join('\n')}`);

  const lineas = [`Fotos: ${r.fotos}`];
  if (r.parciales) {
    const a = analizar(r.parciales.parciales);
    lineas.push(
      `Parciales: ${r.parciales.parciales.length} (${r.parciales.fuente})`,
      `Km más rápido: ${a.masRapido.km} (${formatRitmo(a.masRapido.ritmoS)}/km) · más lento: ${a.masLento.km} (${formatRitmo(a.masLento.ritmoS)}/km)`,
      `Mitades: ${formatTiempo(a.primeraMitadS)} / ${formatTiempo(a.segundaMitadS)} (${formatDiferencia(a.diferenciaMitadesS)})`,
    );
  } else {
    lineas.push('Parciales: ninguno');
  }
  p.note(lineas.join('\n'), 'Resumen');
  p.outro('Escribe tus sensaciones en race.md y mírala con: npm run dev');
} catch (e) {
  s.error('No se ha podido crear la carrera');
  p.log.error((e as Error).message);
  process.exit(1);
}
