import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { fijosParaBorrador, importePropuesto, type Datos } from '../src/data/cuentas';
import { KakeboDB, type GastoFijo } from '../src/data/db';
import { Repo } from '../src/data/repo';

const e = (x: number) => Math.round(x * 100);
let n = 0;
function fijo(mes_id: string, concepto_id: string, importe: number, extra: Partial<GastoFijo> = {}): GastoFijo {
  return {
    id: `f${n++}`, kakebo_id: 'local', creado: '', modificado: '', borrado: false,
    mes_id, concepto_id, importe: e(importe), tipo: 'estimado', real: null, gasto_diferencia_id: null, compra_id: null, ...extra,
  } as GastoFijo;
}
const datos = (fijos: GastoFijo[]) => ({ fijos }) as unknown as Datos;

describe('Gastos fijos que cambian (luz, gas, agua)', () => {
  it('los de cada 2 meses solo entran en el borrador de los meses que toca', () => {
    const d = datos([
      fijo('2027-01', 'agua', 30, { frecuencia: 'bimestral' }),
      fijo('2027-01', 'alquiler', 500, { tipo: 'invariable' }),
    ]);
    expect(fijosParaBorrador(d, '2027-02').map((f) => f.concepto_id)).toEqual(['alquiler']);
    // marzo mira dos meses atrás para los de cada 2 meses
    const d2 = datos([...d.fijos, fijo('2027-02', 'alquiler', 500, { tipo: 'invariable' })]);
    expect(fijosParaBorrador(d2, '2027-03').map((f) => f.concepto_id).sort()).toEqual(['agua', 'alquiler']);
  });

  it('los mensuales y los invariables se copian del mes anterior como siempre', () => {
    const d = datos([fijo('2027-01', 'gas', 45), fijo('2027-01', 'alquiler', 500, { tipo: 'invariable' })]);
    const b = fijosParaBorrador(d, '2027-02');
    expect(b).toEqual([
      { concepto_id: 'gas', tipo: 'estimado', frecuencia: 'mensual', estimar: 'media3', importe: e(45) },
      { concepto_id: 'alquiler', tipo: 'invariable', importe: e(500) },
    ]);
  });

  it('media de las 3 últimas facturas reales, redondeada al euro hacia arriba', () => {
    const d = datos([
      fijo('2027-01', 'gas', 40, { real: e(38.1) }),
      fijo('2027-02', 'gas', 40, { real: e(51.2) }),
      fijo('2027-03', 'gas', 45, { real: e(42.75) }),
      fijo('2027-04', 'gas', 45, { real: e(47.3) }),
      fijo('2027-05', 'gas', 48),
    ]);
    // últimas 3 reales: 47,30 + 42,75 + 51,20 = 141,25 / 3 = 47,08 → 48
    expect(importePropuesto(d, '2027-06', { concepto_id: 'gas', importe: e(48), estimar: 'media3' })).toBe(e(48));
    // sin facturas reales, el importe de la última vez
    expect(importePropuesto(datos([fijo('2027-01', 'gas', 44)]), '2027-02', { concepto_id: 'gas', importe: e(44) })).toBe(e(44));
  });

  it('media del mismo mes de los últimos 3 años (factura real, o lo estimado si no la tiene)', () => {
    const luz = (mes: string, imp: number, real?: number) => fijo(mes, 'luz', imp, real === undefined ? {} : { real: e(real) });
    const d = datos([
      luz('2027-01', 90, 112.4), luz('2027-02', 95),
      luz('2028-01', 110, 120.6), luz('2029-01', 115, 101), luz('2030-01', 118, 130),
    ]);
    const prop = (mes: string) => importePropuesto(d, mes, { concepto_id: 'luz', importe: e(60), estimar: 'mismo_mes' });
    expect(prop('2028-01')).toBe(e(113)); // solo 2027: 112,40 → 113
    expect(prop('2029-01')).toBe(e(117)); // (112,40 + 120,60) / 2 = 116,50 → 117
    expect(prop('2030-01')).toBe(e(112)); // (112,40 + 120,60 + 101) / 3 = 111,33 → 112
    expect(prop('2031-01')).toBe(e(118)); // 2030, 2029 y 2028: (130 + 101 + 120,60) / 3 = 117,20 → 118
    expect(prop('2028-02')).toBe(e(95)); // sin factura real, lo estimado
    // en 2027 aún no hay años anteriores: se queda el importe de la última vez
    expect(importePropuesto(d, '2027-03', { concepto_id: 'luz', importe: e(95), estimar: 'mismo_mes' })).toBe(e(95));
  });

  it('no se mezclan las facturas de otro concepto ni las borradas', () => {
    const d = datos([fijo('2027-01', 'agua', 30, { real: e(80) }), fijo('2027-02', 'gas', 40, { real: e(90), borrado: true })]);
    expect(importePropuesto(d, '2027-03', { concepto_id: 'gas', importe: e(40) })).toBe(e(40));
  });

  it('guardar un gasto fijo estimado guarda su frecuencia y su forma de estimar; un invariable no', async () => {
    const repo = new Repo(new KakeboDB(`fijos-var-${n++}`));
    await repo.init();
    await repo.prepararMes(2027, 1);
    const luz = (await repo.conceptos()).find((c) => c.nombre === 'Luz')!;
    await repo.guardarFijo('2027-01', { concepto_id: luz.id, importe: e(90), tipo: 'estimado', frecuencia: 'bimestral', estimar: 'mismo_mes' });
    await repo.guardarFijo('2027-01', { concepto_id: luz.id, importe: e(20), tipo: 'invariable', frecuencia: 'bimestral' });
    const fs = (await repo.datos()).fijos.filter((f) => f.mes_id === '2027-01');
    expect(fs.find((f) => f.tipo === 'estimado')).toMatchObject({ frecuencia: 'bimestral', estimar: 'mismo_mes' });
    expect(fs.find((f) => f.tipo === 'invariable')?.frecuencia).toBeUndefined();
  });
});
