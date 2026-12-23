/**
 * Cálculos de pantalla: convierte los gastos guardados en lo que muestran
 * Apuntar y Ver. No guarda nada; todo sale del núcleo de cálculo.
 */
import { kakeboMonth, weekOfDate, addDays, type KakeboMonth, type LocalDate, type Week } from '../core/calendar';
import type { Cents } from '../core/money';
import {
  CATEGORIES,
  categoryTotalsBetween,
  totalBetween,
  weeklyWallets,
  type Category,
  type CategoryTotals,
  type Expense,
  type WeekSummary,
  type PiggyWithdrawal,
} from '../core/month';

/** Presupuesto de un mes para el monedero: ④ sin hucha y salidas de la hucha con su fecha. */
export interface PresuMes {
  base: Cents;
  salidas: PiggyWithdrawal[];
}
export type PresuFn = (date: LocalDate) => PresuMes | null;
import type { Concepto, Gasto } from '../data/db';

export function toExpenses(gastos: readonly Gasto[], conceptos: ReadonlyMap<string, Concepto>): Expense[] {
  return gastos.map((g) => ({
    date: g.fecha,
    amount: g.importe,
    category: g.categoria,
    concept: conceptos.get(g.concepto_id)?.nombre ?? '—',
  }));
}

export interface Monedero {
  /** null = presupuesto pendiente (RN5). */
  inicio: Cents | null;
  gastado: Cents;
  quedan: Cents | null;
}

export interface VistaSemana {
  month: KakeboMonth;
  week: Week;
  monedero: Monedero;
  porCategoria: CategoryTotals;
  porDia: { fecha: LocalDate; total: Cents; porCategoria: CategoryTotals }[];
}

export interface VistaMes {
  month: KakeboMonth;
  presupuesto: Cents | null;
  gastado: Cents;
  disponible: Cents | null;
  semanas: (WeekSummary | { index: number; start: LocalDate; end: LocalDate; spent: Cents; wallet: null; remaining: null })[];
  porCategoria: CategoryTotals;
}

function gastosDelMes(expenses: readonly Expense[], m: KakeboMonth): Expense[] {
  return expenses.filter((e) => e.date >= m.start && e.date <= m.end);
}

export function vistaMes(expenses: readonly Expense[], date: LocalDate, presuFn: PresuFn): VistaMes {
  const { month } = weekOfDate(date);
  const presu = presuFn(date);
  const presupuesto = presu === null ? null : presu.base + presu.salidas.reduce((a, s) => a + s.amount, 0);
  const delMes = gastosDelMes(expenses, month);
  const gastado = totalBetween(delMes, month.start, month.end);
  const semanas =
    presupuesto === null
      ? month.weeks.map((w) => ({ ...w, spent: totalBetween(delMes, w.start, w.end), wallet: null, remaining: null }))
      : weeklyWallets(month, presu!.base, delMes, presu!.salidas);
  return {
    month,
    presupuesto,
    gastado,
    disponible: presupuesto === null ? null : presupuesto - gastado,
    semanas,
    porCategoria: categoryTotalsBetween(delMes, month.start, month.end),
  };
}

export function vistaSemana(expenses: readonly Expense[], date: LocalDate, presuFn: PresuFn): VistaSemana {
  const { month, week } = weekOfDate(date);
  const mes = vistaMes(expenses, date, presuFn);
  const s = mes.semanas[week.index - 1];
  const porDia = [];
  for (let i = 0; i < 7; i++) {
    const fecha = addDays(week.start, i);
    porDia.push({
      fecha,
      total: totalBetween(expenses, fecha, fecha),
      porCategoria: categoryTotalsBetween(expenses, fecha, fecha),
    });
  }
  return {
    month,
    week,
    monedero: { inicio: s.wallet, gastado: s.spent, quedan: s.remaining },
    porCategoria: categoryTotalsBetween(expenses, week.start, week.end),
    porDia,
  };
}

/**
 * Estimado para gastar en una semana (adaptación digital, no está en el libro):
 * lo que hay al empezar la semana ÷ semanas que quedan del mes, contando esta.
 * Se redondea hacia cero al céntimo; en la última semana es todo lo que queda.
 */
export function estimadoSemana(inicio: Cents, semanaIndex: number, semanasDelMes: number): Cents {
  const quedan = Math.max(1, semanasDelMes - semanaIndex + 1);
  return Math.trunc(inicio / quedan);
}

export function maxCategoria(t: CategoryTotals): Cents {
  return Math.max(1, ...CATEGORIES.map((c: Category) => t[c]));
}

export { kakeboMonth };
