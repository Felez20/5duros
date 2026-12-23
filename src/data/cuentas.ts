/**
 * Cuentas de cada mes a partir de lo guardado (DATA_MODEL: «guardado frente a
 * calculado»). Nada de esto se guarda, salvo la foto al cerrar (RN14).
 */
import { kakeboMonth, kakeboYear, previousMonthRef, type LocalDate } from '../core/calendar';
import { sum, type Cents } from '../core/money';
import {
  carryoverToNextMonth,
  categoryTotalsBetween,
  computeBudget,
  computeMonthResult,
  monthSavings,
  piggyBalance,
  type Budget,
  type CategoryTotals,
  type DestinationPart,
  type Expense,
  type MonthResult,
  type PiggyWithdrawal,
} from '../core/month';
import { mesId, type Cierre, type EstimarFijo, type FrecuenciaFijo, type GastoFijo, type Ingreso, type Mes, type MesId, type MovimientoHucha } from './db';

export interface Datos {
  meses: Mes[];
  ingresos: Ingreso[];
  fijos: GastoFijo[];
  cierres: Cierre[];
  hucha: MovimientoHucha[];
  expenses: Expense[];
}

export function refDeMes(id: MesId): { year: number; month: number } {
  const [y, m] = id.split('-').map(Number);
  return { year: y, month: m };
}

export function mesAnterior(id: MesId): MesId {
  const p = previousMonthRef(refDeMes(id));
  return mesId(p.year, p.month);
}

export function mesSiguiente(id: MesId): MesId {
  const { year, month } = refDeMes(id);
  return month === 12 ? mesId(year + 1, 1) : mesId(year, month + 1);
}

export const ingresosNormales = (d: Datos, id: MesId) =>
  d.ingresos.filter((i) => i.mes_id === id && !i.borrado && i.origen === 'normal');
export const fijosDe = (d: Datos, id: MesId) => d.fijos.filter((f) => f.mes_id === id && !f.borrado);
/** Gasto fijo propio (no viene de una compra con tarjeta ni de un imprevisto). */
const fijoPropio = (f: GastoFijo) => !f.compra_id && !f.imprevisto_id;
const alEuro = (c: Cents): Cents => Math.ceil(c / 100) * 100;

/**
 * Importe propuesto para un gasto fijo estimado en el borrador de `destino`
 * (adaptación digital). El libro pide estimar con la media de las facturas y
 * redondear al alza: aquí se redondea al euro.
 * - media3: media de las 3 últimas facturas reales de ese concepto.
 * - mismo_mes: media del mismo mes de los últimos 3 años (factura real o, si
 *   no la hay, lo estimado), para gastos que cambian con la estación (luz).
 *   Con un solo año, ese; con dos, la media de los dos.
 * Sin datos, se queda el importe de la última vez (`anterior`).
 */
export function importePropuesto(d: Datos, destino: MesId, f: Pick<GastoFijo, 'concepto_id' | 'importe' | 'estimar'>): Cents {
  const mismos = d.fijos.filter((x) => !x.borrado && fijoPropio(x) && x.concepto_id === f.concepto_id && x.mes_id < destino);
  if ((f.estimar ?? 'media3') === 'mismo_mes') {
    const { year, month } = refDeMes(destino);
    const anios = [1, 2, 3]
      .map((k) => mismos.find((x) => x.mes_id === mesId(year - k, month)))
      .filter((x): x is GastoFijo => !!x)
      .map((x) => x.real ?? x.importe);
    return anios.length ? alEuro(Math.ceil(sum(anios) / anios.length)) : f.importe;
  }
  const reales = mismos.filter((x) => x.real !== null).sort((a, b) => b.mes_id.localeCompare(a.mes_id)).slice(0, 3);
  if (!reales.length) return f.importe;
  return alEuro(Math.ceil(sum(reales.map((x) => x.real!)) / reales.length));
}

export interface FijoBorrador {
  concepto_id: string;
  importe: Cents;
  tipo: 'invariable' | 'estimado';
  frecuencia?: FrecuenciaFijo;
  estimar?: EstimarFijo;
}

/**
 * Gastos fijos que entran en el borrador de `id` (F2.1): los mensuales del mes
 * anterior y los de cada 2 meses de hace dos meses. Los estimados llevan el
 * importe propuesto.
 */
export function fijosParaBorrador(d: Datos, id: MesId): FijoBorrador[] {
  const prev = mesAnterior(id);
  const origen = [
    ...fijosDe(d, prev).filter((f) => fijoPropio(f) && f.frecuencia !== 'bimestral'),
    ...fijosDe(d, mesAnterior(prev)).filter((f) => fijoPropio(f) && f.tipo === 'estimado' && f.frecuencia === 'bimestral'),
  ];
  return origen.map((f) => {
    if (f.tipo !== 'estimado') return { concepto_id: f.concepto_id, importe: f.importe, tipo: f.tipo };
    return {
      concepto_id: f.concepto_id, tipo: f.tipo, frecuencia: f.frecuencia ?? 'mensual', estimar: f.estimar ?? 'media3',
      importe: importePropuesto(d, id, f),
    };
  });
}

export const cierreDe = (d: Datos, id: MesId) => d.cierres.find((c) => c.mes_id === id && !c.borrado && c.confirmado);

export function salidasHucha(d: Datos, id: MesId): PiggyWithdrawal[] {
  return d.hucha
    .filter((h) => !h.borrado && h.mes_id === id && h.origen === 'salida')
    .map((h) => ({ date: h.fecha, amount: -h.importe }));
}

/** Presupuesto del mes, o null si aún no está confirmado (RN5). */
export function presupuestoDe(d: Datos, id: MesId): Budget | null {
  const mes = d.meses.find((m) => m.id === id && !m.borrado);
  if (!mes || mes.estado === 'borrador') return null;
  return budgetDeBorrador(d, mes);
}

/** Cálculo de ①, ②, ③ y ④ con lo que haya en el borrador (lanza si la opción no es válida). */
export function budgetDeBorrador(d: Datos, mes: Mes): Budget {
  const km = kakeboMonth(mes.year, mes.month);
  return computeBudget({
    incomes: ingresosNormales(d, mes.id).map((i) => i.importe),
    fixedExpenses: fijosDe(d, mes.id).map((f) => f.importe),
    option: mes.opcion,
    plannedSaving: mes.ahorroPrevio ?? undefined,
    weeklyPlan: mes.gastoSemanal ?? undefined,
    weeks: km.weeks.length,
    carryover: mes.arrastre,
    piggyWithdrawals: salidasHucha(d, mes.id).map((p) => p.amount),
  });
}

export function resultadoDe(d: Datos, id: MesId): MonthResult | null {
  const b = presupuestoDe(d, id);
  if (!b) return null;
  const { year, month } = refDeMes(id);
  const km = kakeboMonth(year, month);
  const delMes = d.expenses.filter((e) => e.date >= km.start && e.date <= km.end);
  return computeMonthResult(km, b, delMes, salidasHucha(d, id));
}

export function ahorroFacturas(d: Datos, id: MesId): Cents[] {
  return fijosDe(d, id)
    .filter((f) => f.real !== null && f.real < f.importe)
    .map((f) => f.importe - (f.real as Cents));
}

export function inesperadosAlAhorro(d: Datos, id: MesId): Cents[] {
  return d.ingresos
    .filter((i) => !i.borrado && i.mes_id === id && i.origen === 'inesperado' && i.destino === 'ahorro')
    .map((i) => i.importe);
}

/** Ahorro del mes según BUSINESS_RULES, con el reparto que se indique (o el del cierre). */
export function ahorroDe(d: Datos, id: MesId, reparto?: DestinationPart[]): Cents {
  const mes = d.meses.find((m) => m.id === id);
  if (!mes || mes.estado === 'borrador') return 0;
  const b = presupuestoDe(d, id)!;
  const cierre = cierreDe(d, id);
  return monthSavings({
    option: mes.opcion,
    plannedSaving: b.plannedSaving,
    distribution: reparto ?? ((cierre?.reparto ?? []) as DestinationPart[]),
    billSavings: ahorroFacturas(d, id),
    unexpectedToSavings: inesperadosAlAhorro(d, id),
  });
}

export function arrastreDesde(d: Datos, idAnterior: MesId): Cents {
  const c = cierreDe(d, idAnterior);
  return c ? carryoverToNextMonth(c.reparto as DestinationPart[]) : 0;
}

export function saldoHucha(d: Datos): Cents {
  return piggyBalance(d.hucha.filter((h) => !h.borrado).map((h) => ({ amount: h.importe })));
}

/** Ahorro acumulado de los meses cerrados de un año Kakebo (F7.4, sin meta). */
export function ahorroAnual(d: Datos, year: number): Cents {
  return sum(d.meses.filter((m) => m.year === year && m.estado === 'cerrado').map((m) => ahorroDe(d, m.id)));
}

export function mesDeFecha(d: Datos, fecha: LocalDate, monthOf: (f: LocalDate) => { year: number; month: number }): Mes | undefined {
  const r = monthOf(fecha);
  return d.meses.find((m) => m.id === mesId(r.year, r.month));
}

// ───── Año (F7.1 a F7.4) ─────

export interface FilaAnual {
  month: number;
  id: MesId;
  estado: 'sin_preparar' | 'borrador' | 'abierto' | 'cerrado';
  income: Cents | null;
  fixed: Cents | null;
  available: Cents | null;
  spent: Cents;
  ahorro: Cents | null;
}

/** Los 12 meses de un año Kakebo con ①, ②, ④, ⑤ y el ahorro de los cerrados. */
export function resumenAnual(d: Datos, year: number): FilaAnual[] {
  const filas: FilaAnual[] = [];
  for (let month = 1; month <= 12; month++) {
    const id = mesId(year, month);
    const km = kakeboMonth(year, month);
    const mes = d.meses.find((m) => m.id === id && !m.borrado);
    const b = presupuestoDe(d, id);
    const spent = sum(d.expenses.filter((e) => e.date >= km.start && e.date <= km.end).map((e) => e.amount));
    filas.push({
      month, id,
      estado: mes ? mes.estado : 'sin_preparar',
      income: b ? b.income : null,
      fixed: b ? b.fixed : null,
      available: b ? b.available : null,
      spent,
      ahorro: mes?.estado === 'cerrado' ? ahorroDe(d, id) : null,
    });
  }
  return filas;
}

/** Gasto del año por categoría, con todos los gastos de sus fechas (F7.3). */
export function categoriasDelAnio(d: Datos, year: number): CategoryTotals {
  const ky = kakeboYear(year);
  return categoryTotalsBetween(d.expenses, ky.start, ky.end);
}

/** Gasto de un concepto vigilado mes a mes en un año (F6.2, RN11: no se suma a nada). */
export function conceptoPorMes(d: Datos, year: number, concepto: string): Cents[] {
  const r: Cents[] = [];
  for (let month = 1; month <= 12; month++) {
    const km = kakeboMonth(year, month);
    r.push(sum(d.expenses.filter((e) => e.concept === concepto && e.date >= km.start && e.date <= km.end).map((e) => e.amount)));
  }
  return r;
}
