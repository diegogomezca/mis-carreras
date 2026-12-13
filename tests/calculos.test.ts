import { describe, expect, it } from 'vitest';
import {
  esFechaValida, formatDiferencia, formatFecha, formatKm, formatRitmo, formatTiempo, parseTiempo,
} from '../src/lib/tiempo.ts';
import { analizar } from '../src/lib/analisis.ts';
import { categoria, marcasPersonales, resumenPorAno } from '../src/lib/resumen.ts';
import { esquemaCarrera, esquemaParciales, explicarError } from '../src/lib/esquema.ts';
import { z } from 'astro/zod';
import { calcularParciales, haversine } from '../scripts/lib/parciales.ts';
import { leerGpx } from '../scripts/lib/gpx.ts';

describe('tiempo', () => {
  it('lee H:MM:SS y MM:SS', () => {
    expect(parseTiempo('3:28:15')).toBe(12495);
    expect(parseTiempo('47:52')).toBe(2872);
    expect(parseTiempo('0:47:52')).toBe(2872);
    expect(parseTiempo('1:44:30.5')).toBe(6270.5);
  });
  it('rechaza formatos raros', () => {
    for (const t of ['3h28', '1:5:00', '47:60', '', 'abc', '1:60:00']) expect(parseTiempo(t)).toBeNull();
  });
  it('formatea', () => {
    expect(formatTiempo(12495)).toBe('3:28:15');
    expect(formatTiempo(2872)).toBe('47:52');
    expect(formatRitmo(296.2)).toBe('4:56');
    expect(formatRitmo(299.6)).toBe('5:00');
    expect(formatDiferencia(-7)).toBe('−0:07');
    expect(formatDiferencia(12)).toBe('+0:12');
    expect(formatKm(42.195)).toBe('42,195');
    expect(formatKm(10)).toBe('10');
    expect(formatFecha('2025-12-07')).toBe('7 dic 2025');
    expect(formatFecha('2025-12-07', 'larga')).toBe('7 de diciembre de 2025');
  });
  it('valida fechas reales', () => {
    expect(esFechaValida('2024-02-29')).toBe(true);
    expect(esFechaValida('2025-02-29')).toBe(false);
    expect(esFechaValida('2025-2-1')).toBe(false);
  });
});

describe('esquema', () => {
  const esquema = esquemaCarrera(z.string());
  const base = {
    titulo: 'X', fecha: '2025-12-07', lugar: 'Y', distanciaKm: 10, tiempo: '47:52', dorsal: './dorsal.jpg',
  };
  it('acepta una carrera válida y pone valores por defecto', () => {
    const r = esquema.parse(base);
    expect(r.tipo).toBe('asfalto');
    expect(r.estado).toBe('terminada');
  });
  it('acepta la fecha como Date (así la entrega YAML)', () => {
    expect(esquema.parse({ ...base, fecha: new Date('2025-12-07') }).fecha).toBe('2025-12-07');
  });
  it('da errores claros', () => {
    const r = esquema.safeParse({ ...base, tiempo: '3h28', fecha: '2025-13-01', titulo: undefined });
    expect(r.success).toBe(false);
    const msgs = explicarError(r.error!);
    expect(msgs).toContain('tiempo: formato H:MM:SS o MM:SS (recibido "3h28")');
    expect(msgs.some((m) => m.startsWith('fecha:'))).toBe(true);
    expect(msgs).toContain('titulo: es obligatorio');
  });
  it('pide comillas si YAML convierte el tiempo en número', () => {
    const r = esquema.safeParse({ ...base, tiempo: 12495 });
    expect(explicarError(r.error!)).toContain('tiempo: escríbelo entre comillas, p. ej. tiempo: "3:28:15"');
  });
  it('comprueba la numeración de los parciales', () => {
    const r = esquemaParciales.safeParse({
      fuente: 'manual',
      parciales: [{ km: 1, distanciaM: 1000, tiempoS: 300 }, { km: 3, distanciaM: 1000, tiempoS: 300 }],
    });
    expect(r.success).toBe(false);
  });
});

describe('análisis km a km', () => {
  const parciales = [
    { km: 1, distanciaM: 1000, tiempoS: 300 },
    { km: 2, distanciaM: 1000, tiempoS: 290 },
    { km: 3, distanciaM: 1000, tiempoS: 280 },
    { km: 4, distanciaM: 1000, tiempoS: 270 },
    { km: 5, distanciaM: 200, tiempoS: 50 }, // 4:10/km pero demasiado corto para contar
  ];
  const a = analizar(parciales);
  it('detecta km más rápido y más lento ignorando el último corto', () => {
    expect(a.masRapido.km).toBe(4);
    expect(a.masLento.km).toBe(1);
    expect(a.filas[4].cuenta).toBe(false);
    expect(a.filas[4].ritmoS).toBe(250);
  });
  it('calcula las mitades por distancia', () => {
    // 4200 m: la mitad está en 2100 m → 300 + 290 + 0.1 * 280
    expect(a.primeraMitadS).toBeCloseTo(618);
    expect(a.segundaMitadS).toBeCloseTo(1190 - 618);
    expect(a.tipoSplit).toBe('negative');
  });
});

describe('resumen y marcas', () => {
  const carreras = [
    { id: 'a', titulo: 'A', fecha: '2024-03-01', distanciaKm: 10, tiempoS: 3000, estado: 'terminada' as const },
    { id: 'b', titulo: 'B', fecha: '2024-10-01', distanciaKm: 10, tiempoS: 2900, estado: 'terminada' as const },
    { id: 'c', titulo: 'C', fecha: '2025-04-01', distanciaKm: 10.05, tiempoS: 2950, estado: 'terminada' as const },
    { id: 'd', titulo: 'D', fecha: '2025-10-01', distanciaKm: 42.195, tiempoS: 13000, estado: 'dnf' as const },
  ];
  it('agrupa por año, el más reciente primero', () => {
    const r = resumenPorAno(carreras);
    expect(r.map((x) => x.ano)).toEqual([2025, 2024]);
    expect(r[1].km).toBe(20);
    expect(r[1].mejorRitmo?.id).toBe('b');
    expect(r[0].mejorRitmo?.id).toBe('c'); // la DNF no cuenta
  });
  it('marca las marcas personales en su momento', () => {
    const m = marcasPersonales(carreras);
    expect([...m.keys()]).toEqual(['a', 'b']);
    expect(categoria(21.1)).toBe('Media');
    expect(categoria(15)).toBeUndefined();
  });
});

describe('parciales desde GPX', () => {
  it('haversine ≈ 111 km por grado de latitud', () => {
    expect(haversine(40, -3, 41, -3)).toBeGreaterThan(111000);
    expect(haversine(40, -3, 41, -3)).toBeLessThan(111300);
  });
  it('divide una actividad sintética en kilómetros', () => {
    // 2,5 km hacia el norte a 5:00/km, un punto cada 10 m, subiendo 1 m cada 100 m.
    const grados = 10 / 111195;
    const puntos = Array.from({ length: 251 }, (_, i) => ({
      t: i * 3, lat: 40 + i * grados, lon: -3, ele: 600 + i / 10, fc: 150,
    }));
    const { parciales, distanciaTotalM } = calcularParciales(puntos);
    expect(distanciaTotalM).toBeCloseTo(2500, -1);
    expect(parciales).toHaveLength(3);
    expect(parciales[0].tiempoS).toBeCloseTo(300, 0);
    expect(parciales[0].desnivelPos).toBeGreaterThanOrEqual(9);
    expect(parciales[0].desnivelNeg).toBe(0);
    expect(parciales[2].distanciaM).toBeCloseTo(500, -1);
    expect(parciales[0].fcMedia).toBe(150);
  });
  it('lee un GPX con FC en extensiones', () => {
    const gpx = `<?xml version="1.0"?><gpx><trk><trkseg>
      <trkpt lat="40" lon="-3"><ele>600</ele><time>2025-01-01T10:00:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>140</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>
      <trkpt lat="40.001" lon="-3"><ele>601</ele><time>2025-01-01T10:00:30Z</time></trkpt>
    </trkseg></trk></gpx>`;
    const p = leerGpx(gpx);
    expect(p).toHaveLength(2);
    expect(p[0].fc).toBe(140);
    expect(p[1].t).toBe(30);
  });
  it('explica qué falla en un archivo que no es GPX', () => {
    expect(() => leerGpx('<tcx></tcx>')).toThrow(/no parece un GPX/);
  });
});
