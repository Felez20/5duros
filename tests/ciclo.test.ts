import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { KakeboDB } from '../src/data/db';
import { Repo } from '../src/data/repo';
import { ahorroDe, presupuestoDe, resultadoDe, saldoHucha, fijosDe, ingresosNormales } from '../src/data/cuentas';

let repo: Repo;
let n = 0;
const e = (x: number) => Math.round(x * 100);
beforeEach(async () => {
  repo = new Repo(new KakeboDB(`ciclo-${n++}`));
  await repo.init();
});
const concepto = async (nombre: string) => (await repo.conceptos()).find((c) => c.nombre === nombre)!;

/** Prepara enero de 2027 con las cifras del ejemplo del método. */
async function eneroEjemplo(opcion: 'A' | 'B' | 'C' = 'A', valor: number | null = null) {
  await repo.prepararMes(2027, 1);
  await repo.guardarIngreso('2027-01', { concepto: 'Nómina', importe: e(1050) });
  await repo.guardarIngreso('2027-01', { concepto: 'Extra', importe: e(200) });
  const luz = await concepto('Luz');
  for (const x of [280, 25, 20, 50, 13, 40, 9, 80, 20]) await repo.guardarFijo('2027-01', { concepto_id: (await concepto('Alquiler o hipoteca')).id, importe: e(x), tipo: 'invariable' });
  await repo.guardarFijo('2027-01', { concepto_id: luz.id, importe: e(40), tipo: 'estimado' });
  await repo.elegirOpcion('2027-01', opcion, valor === null ? null : e(valor));
}

describe('Preparar el mes', () => {
  it('CA-M2 / RN5: antes de confirmar, el presupuesto está pendiente y se pueden apuntar gastos', async () => {
    await eneroEjemplo();
    expect(presupuestoDe(await repo.datos(), '2027-01')).toBeNull();
    await repo.apuntarGasto({ fecha: '2027-01-05', importe: 500, concepto_id: (await concepto('Bares')).id });
  });

  it('un mes anterior borrado (datos de prueba) no impide confirmar el siguiente', async () => {
    const t = new Date().toISOString();
    await repo.db.meses.put({ id: '2026-12', kakebo_id: 'local', year: 2026, month: 12, estado: 'abierto', opcion: 'A', arrastre: 0, ahorroPrevio: 0, gastoSemanal: null, paso: 4, creado: t, modificado: t, borrado: true } as never);
    await eneroEjemplo();
    await repo.confirmarMes('2027-01');
    const b = presupuestoDe(await repo.datos(), '2027-01')!;
    expect([b.income, b.fixed, b.available]).toEqual([e(1250), e(577), e(673)]);
  });

  it('CA-C1/C2: al confirmar, ① 1.250, ② 577, ④ 673 (A)', async () => {
    await eneroEjemplo();
    await repo.confirmarMes('2027-01');
    const b = presupuestoDe(await repo.datos(), '2027-01')!;
    expect([b.income, b.fixed, b.available]).toEqual([e(1250), e(577), e(673)]);
  });

  it('CA-M3: en B no acepta ③ = 0 ni mayor que ① − ②', async () => {
    await eneroEjemplo('B', 0);
    await expect(repo.confirmarMes('2027-01')).rejects.toThrow(/RN6/);
    await repo.elegirOpcion('2027-01', 'B', e(700));
    await expect(repo.confirmarMes('2027-01')).rejects.toThrow(/RN6/);
    await repo.elegirOpcion('2027-01', 'B', e(80));
    await repo.confirmarMes('2027-01');
    expect(presupuestoDe(await repo.datos(), '2027-01')!.available).toBe(e(593));
  });

  it('opción C en enero (4 semanas): 100 €/semana → ④ 400 y ③ 273', async () => {
    await eneroEjemplo('C', 100);
    await repo.confirmarMes('2027-01');
    const b = presupuestoDe(await repo.datos(), '2027-01')!;
    expect([b.available, b.plannedSaving]).toEqual([e(400), e(273)]);
  });

  it('F2.6: como máximo 3 objetivos', async () => {
    await repo.prepararMes(2027, 1);
    for (const t of ['a', 'b', 'c']) await repo.guardarObjetivo('2027-01', { tipo: 'objetivo', texto: t });
    await expect(repo.guardarObjetivo('2027-01', { tipo: 'objetivo', texto: 'd' })).rejects.toThrow(/3/);
    await repo.guardarObjetivo('2027-01', { tipo: 'promesa', texto: 'p' });
  });
});

describe('Cerrar el mes', () => {
  async function eneroCerrable(opcion: 'A' | 'B' = 'A') {
    await eneroEjemplo(opcion, opcion === 'B' ? 80 : null);
    await repo.confirmarMes('2027-01');
    await repo.apuntarGasto({ fecha: '2027-01-05', importe: e(571), concepto_id: (await concepto('Alimentación')).id });
  }

  it('CA-M7: no cierra si el reparto no suma exactamente el saldo', async () => {
    await eneroCerrable();
    const r = resultadoDe(await repo.datos(), '2027-01')!;
    expect(r.balance).toBe(e(102));
    await expect(repo.cerrarMes('2027-01', { reparto: [{ destination: 'ahorro', amount: e(100) }], evaluacion: { objetivos: null, promesas: null, ahorro: null }, reflexion: '', hoy: '2027-01-31' })).rejects.toThrow(/RN17/);
  });

  it('reparto 50 ahorro / 30 siguiente / 22 hucha; CA-M1 el borrador de febrero trae arrastre, ingresos y fijos', async () => {
    await eneroCerrable();
    await repo.cerrarMes('2027-01', {
      reparto: [{ destination: 'ahorro', amount: e(50) }, { destination: 'mes_siguiente', amount: e(30) }, { destination: 'hucha', amount: e(22) }],
      evaluacion: { objetivos: 'si', promesas: 'casi', ahorro: null }, reflexion: 'Bien', hoy: '2027-01-31',
    });
    let d = await repo.datos();
    expect(ahorroDe(d, '2027-01')).toBe(e(50));
    expect(saldoHucha(d)).toBe(e(22));
    const feb = await repo.prepararMes(2027, 2);
    d = await repo.datos();
    expect(feb.arrastre).toBe(e(30));
    expect(ingresosNormales(d, '2027-02')).toHaveLength(2);
    expect(fijosDe(d, '2027-02')).toHaveLength(10);
    await repo.confirmarMes('2027-02');
    expect(presupuestoDe(await repo.datos(), '2027-02')!.available).toBe(e(673 + 30));
  });

  it('CA-M8 / RN14: un mes cerrado no admite gastos ni cambios', async () => {
    await eneroCerrable();
    await repo.cerrarMes('2027-01', { reparto: [{ destination: 'ahorro', amount: e(102) }], evaluacion: { objetivos: null, promesas: null, ahorro: null }, reflexion: '', hoy: '2027-01-31' });
    await expect(repo.apuntarGasto({ fecha: '2027-01-10', importe: 100, concepto_id: (await concepto('Bares')).id })).rejects.toThrow(/RN14/);
    const g = (await repo.gastos())[0];
    await expect(repo.borrarGasto(g.id)).rejects.toThrow(/RN14/);
    const cierre = (await repo.db.cierres.toArray())[0];
    expect(cierre.foto?.gastado).toBe(e(571));
  });

  it('CA-M9 / RN8: no se prepara febrero sin cerrar enero, pero se apuntan gastos', async () => {
    await eneroCerrable();
    await expect(repo.prepararMes(2027, 2)).rejects.toThrow(/RN8/);
    await repo.apuntarGasto({ fecha: '2027-02-02', importe: 100, concepto_id: (await concepto('Bares')).id });
  });

  it('CA-C4: en B, todo el saldo al ahorro → ahorro 102', async () => {
    await eneroCerrable('B');
    const r = resultadoDe(await repo.datos(), '2027-01')!;
    expect(r.balance).toBe(e(22));
    await repo.cerrarMes('2027-01', { reparto: [{ destination: 'ahorro', amount: e(22) }], evaluacion: { objetivos: null, promesas: null, ahorro: 'si' }, reflexion: '', hoy: '2027-01-31' });
    expect(ahorroDe(await repo.datos(), '2027-01')).toBe(e(102));
  });

  it('déficit: restar del siguiente reduce su ④', async () => {
    await eneroEjemplo();
    await repo.confirmarMes('2027-01');
    await repo.apuntarGasto({ fecha: '2027-01-05', importe: e(703), concepto_id: (await concepto('Alimentación')).id });
    await repo.cerrarMes('2027-01', { reparto: [{ destination: 'restar_del_siguiente', amount: e(30) }], evaluacion: { objetivos: null, promesas: null, ahorro: null }, reflexion: '', hoy: '2027-01-31' });
    await repo.prepararMes(2027, 2);
    await repo.confirmarMes('2027-02');
    expect(presupuestoDe(await repo.datos(), '2027-02')!.available).toBe(e(643));
  });
});

describe('Durante el mes', () => {
  beforeEach(async () => {
    await eneroEjemplo();
    await repo.confirmarMes('2027-01');
  });

  it('CA-M5: factura mayor crea «Diferencia de factura» en Extras; menor suma al ahorro; ② y ④ no cambian', async () => {
    const luz = fijosDe(await repo.datos(), '2027-01').find((f) => f.tipo === 'estimado')!;
    expect(await repo.facturaReal(luz.id, e(52.3), '2027-01-12')).toBe('mayor');
    let gastos = await repo.gastos();
    expect(gastos).toHaveLength(1);
    expect(gastos[0]).toMatchObject({ importe: e(12.3), categoria: 'extras', fecha: '2027-01-12' });
    // corregir a menor: desaparece la diferencia y suma al ahorro
    expect(await repo.facturaReal(luz.id, e(35), '2027-01-13')).toBe('menor');
    gastos = await repo.gastos();
    expect(gastos).toHaveLength(0);
    const d = await repo.datos();
    expect(presupuestoDe(d, '2027-01')!.available).toBe(e(673));
    expect(ahorroDe(d, '2027-01', [])).toBe(e(5));
  });

  it('CA-M6: ingreso inesperado no cambia ④; va a hucha, ahorro o al borrador del siguiente', async () => {
    await repo.apuntarIngresoInesperado({ fecha: '2027-01-10', concepto: 'Lotería', importe: e(100), destino: 'hucha' });
    await repo.apuntarIngresoInesperado({ fecha: '2027-01-11', concepto: 'Venta', importe: e(40), destino: 'ahorro' });
    await repo.apuntarIngresoInesperado({ fecha: '2027-01-12', concepto: 'Regalo', importe: e(60), destino: 'mes_siguiente' });
    let d = await repo.datos();
    expect(presupuestoDe(d, '2027-01')!.available).toBe(e(673));
    expect(saldoHucha(d)).toBe(e(100));
    expect(ahorroDe(d, '2027-01', [])).toBe(e(40));
    await repo.apuntarGasto({ fecha: '2027-01-05', importe: e(673), concepto_id: (await concepto('Alimentación')).id });
    await repo.cerrarMes('2027-01', { reparto: [], evaluacion: { objetivos: null, promesas: null, ahorro: null }, reflexion: '', hoy: '2027-01-31' });
    await repo.prepararMes(2027, 2);
    d = await repo.datos();
    expect(ingresosNormales(d, '2027-02').map((i) => i.importe)).toContain(e(60));
  });

  it('CA-C9: sacar 50 de la hucha sube ④ y el monedero de esa semana; no más que el saldo', async () => {
    await repo.apuntarIngresoInesperado({ fecha: '2027-01-05', concepto: 'Lotería', importe: e(120), destino: 'hucha' });
    await expect(repo.sacarDeHucha('2027-01-13', e(121))).rejects.toThrow(/RN18/);
    await repo.sacarDeHucha('2027-01-13', e(50));
    const d = await repo.datos();
    expect(presupuestoDe(d, '2027-01')!.available).toBe(e(723));
    const r = resultadoDe(d, '2027-01')!;
    expect(r.weeks.map((w) => w.wallet)).toEqual([673, 723, 723, 723].map(e));
    expect(saldoHucha(d)).toBe(e(70));
    expect(ahorroDe(d, '2027-01', [])).toBe(0);
  });

  it('CA-M4: una compra a crédito no cambia el monedero; al cargo cuenta como gasto o como fijo del siguiente', async () => {
    await repo.apuntarCompra({ fecha: '2027-01-08', tarjeta: 'Visa', concepto: 'Nevera', diaCargo: '2027-01-25', interes: 0, importe: e(300) });
    let d = await repo.datos();
    expect(resultadoDe(d, '2027-01')!.spent).toBe(0);
    const [c1] = await repo.db.compras.toArray();
    await repo.resolverCompra(c1.id, 'gasto', '2027-01-25');
    d = await repo.datos();
    expect(resultadoDe(d, '2027-01')!.spent).toBe(e(300));

    await repo.apuntarCompra({ fecha: '2027-01-09', tarjeta: 'Visa', concepto: 'Sofá', diaCargo: '2027-01-26', interes: e(12), importe: e(400) });
    const c2 = (await repo.db.compras.toArray()).find((c) => c.concepto === 'Sofá')!;
    await repo.resolverCompra(c2.id, 'fijo', '2027-01-26');
    await repo.apuntarGasto({ fecha: '2027-01-27', importe: e(373), concepto_id: (await concepto('Alimentación')).id });
    await repo.cerrarMes('2027-01', { reparto: [], evaluacion: { objetivos: null, promesas: null, ahorro: null }, reflexion: '', hoy: '2027-01-31' });
    await repo.prepararMes(2027, 2);
    d = await repo.datos();
    expect(fijosDe(d, '2027-02').some((f) => f.importe === e(412) && f.compra_id === c2.id)).toBe(true);
  });
});

describe('Plan del año (RN10)', () => {
  it('un imprevisto previsto entra con su nombre en los gastos fijos del borrador de su mes', async () => {
    await repo.guardarImprevisto({ anio: 2027, month: 2, concepto: 'Seguro del coche', importe: e(300) });
    await eneroEjemplo();
    await repo.confirmarMes('2027-01');
    await repo.cerrarMes('2027-01', { reparto: [{ destination: 'ahorro', amount: e(673) }], evaluacion: { objetivos: null, promesas: null, ahorro: null }, reflexion: '', hoy: '2027-01-31' });
    await repo.prepararMes(2027, 2);
    const f = fijosDe(await repo.datos(), '2027-02').find((x) => x.nombre === 'Seguro del coche');
    expect(f?.importe).toBe(e(300));
    expect(f?.tipo).toBe('estimado');
  });

  it('si el mes ya está en preparación, el imprevisto entra al guardarlo y se va al borrarlo; no se copia al mes siguiente', async () => {
    await repo.prepararMes(2027, 1);
    await repo.guardarImprevisto({ anio: 2027, month: 1, concepto: 'Dentista', importe: e(90) });
    let d = await repo.datos();
    expect(fijosDe(d, '2027-01').map((x) => x.nombre)).toContain('Dentista');
    const im = (await repo.db.imprevistos.toArray())[0];
    await repo.guardarImprevisto({ id: im.id, anio: 2027, month: 1, concepto: 'Dentista', importe: e(120) });
    d = await repo.datos();
    expect(fijosDe(d, '2027-01').find((x) => x.nombre === 'Dentista')?.importe).toBe(e(120));
    await repo.borrarImprevisto(im.id);
    d = await repo.datos();
    expect(fijosDe(d, '2027-01').some((x) => x.nombre === 'Dentista')).toBe(false);
  });

  it('firmar el compromiso pide nombre', async () => {
    await expect(repo.firmarCompromiso(2027, ' ')).rejects.toThrow();
    await repo.firmarCompromiso(2027, 'Miquel');
    expect((await repo.anio(2027)).compromiso.firmado).not.toBeNull();
  });
});
