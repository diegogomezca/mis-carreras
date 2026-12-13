import { describe, expect, it } from 'vitest';
import { Encoder, Profile, Utils } from '@garmin/fitsdk';
import { leerTcx } from '../scripts/lib/tcx.ts';
import { leerFit } from '../scripts/lib/fit.ts';
import { calcularParciales } from '../scripts/lib/parciales.ts';

const INICIO = Date.UTC(2025, 0, 1, 9, 0, 0);

describe('TCX', () => {
  it('lee puntos usando la distancia del reloj', () => {
    const puntos = Array.from({ length: 201 }, (_, i) => `
      <Trackpoint>
        <Time>${new Date(INICIO + i * 3000).toISOString()}</Time>
        <Position><LatitudeDegrees>${40 + i * 0.0001}</LatitudeDegrees><LongitudeDegrees>-3</LongitudeDegrees></Position>
        <AltitudeMeters>${600 + i * 0.1}</AltitudeMeters>
        <DistanceMeters>${i * 10}</DistanceMeters>
        <HeartRateBpm><Value>${150 + (i % 5)}</Value></HeartRateBpm>
      </Trackpoint>`).join('');
    const tcx = `<?xml version="1.0"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
      <Activities><Activity Sport="Running"><Lap><Track>${puntos}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;
    const p = leerTcx(tcx);
    expect(p).toHaveLength(201);
    expect(p[100]).toMatchObject({ t: 300, distancia: 1000, fc: 150 });
    const { parciales } = calcularParciales(p);
    expect(parciales).toHaveLength(2);
    expect(parciales[0].tiempoS).toBe(300);
    expect(parciales[1].distanciaM).toBe(1000);
  });
  it('explica si no es un TCX', () => {
    expect(() => leerTcx('<gpx></gpx>')).toThrow(/no parece un TCX/);
  });
});

describe('FIT', () => {
  function fitSintetico(): Uint8Array {
    // El tipo de onMesg del SDK no conoce los campos de cada mensaje.
    const enc = new Encoder() as unknown as { onMesg: (n: number, m: Record<string, unknown>) => void; close: () => Uint8Array };
    enc.onMesg(Profile.MesgNum.FILE_ID, {
      type: 'activity', manufacturer: 'development', product: 0, serialNumber: 1,
      timeCreated: Utils.convertDateToDateTime(new Date(INICIO)),
    });
    // 3 km: 4:00, 5:00 y 6:00 min/km, un registro por segundo.
    let d = 0;
    let t = 0;
    for (const ritmo of [240, 300, 360]) {
      for (let s = 0; s < ritmo; s++) {
        enc.onMesg(Profile.MesgNum.RECORD, {
          timestamp: Utils.convertDateToDateTime(new Date(INICIO + t * 1000)),
          distance: d,
          enhancedAltitude: 650,
          heartRate: 160,
        });
        d += 1000 / ritmo;
        t += 1;
      }
    }
    enc.onMesg(Profile.MesgNum.RECORD, { timestamp: Utils.convertDateToDateTime(new Date(INICIO + t * 1000)), distance: d, heartRate: 160 });
    return enc.close();
  }

  it('lee los registros y calcula los parciales', () => {
    const puntos = leerFit(fitSintetico());
    expect(puntos.length).toBe(901);
    const { parciales, distanciaTotalM } = calcularParciales(puntos);
    expect(distanciaTotalM).toBeCloseTo(3000, 0);
    expect(parciales.map((p) => Math.round(p.tiempoS))).toEqual([240, 300, 360]);
    expect(parciales[0].fcMedia).toBe(160);
  });
  it('explica si no es un FIT', () => {
    expect(() => leerFit(new TextEncoder().encode('hola, no soy un FIT'))).toThrow(/no parece un FIT/);
  });
});
