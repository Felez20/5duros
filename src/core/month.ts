/**
 * Cálculos del mes Kakebo (BUSINESS_RULES, «Cálculos»).
 * Todo son sumas y restas en céntimos enteros.
 *
 * Nomenclatura del método:
 *  ① ingresos del mes, ② gastos fijos, ③ ahorro previo (solo opción B),
 *  ④ dinero disponible para el mes, ⑤ total gastado en el mes.
 */
import { type Cents, MoneyError, assertCents, assertPositive, sum } from './money';
import { type KakeboMonth, type LocalDate, isWithin } from './calendar';

export const CATEGORIES = ['supervivencia', 'ocio', 'cultura', 'extras'] as const;
/** Las cuatro categorías fijas (RN1). No se crean, borran ni renombran. */
export type Category = (typeof CATEGORIES)[number];

/**
 * A: se ahorra lo que sobre. B: se aparta ③ al empezar.
 * C (mejora propia, no está en el libro): se fija el gasto previsto por semana;
 * ③ = ① − ② − gasto semanal × semanas del mes, y ④ = gasto semanal × semanas.
 */
export type BudgetOption = 'A' | 'B' | 'C';

export class RuleError extends Error {
  constructor(
    public readonly rule: string,
    message: string,
  ) {
    super(`${rule}: ${message}`);
  }
}

export interface Expense {
  date: LocalDate;
  amount: Cents;
  category: Category;
  concept: string;
}

/** Valida un gasto antes de guardarlo (RN2). */
export function validateExpense(e: Partial<Expense>): asserts e is Expense {
  if (!e.date) throw new RuleError('RN2', 'falta la fecha');
  if (e.amount === undefined) throw new RuleError('RN2', 'falta el importe');
  try {
    assertPositive(e.amount);
  } catch (err) {
    throw new RuleError('RN2', (err as MoneyError).message);
  }
  if (!e.category || !CATEGORIES.includes(e.category)) {
    throw new RuleError('RN2', 'falta la categoría');
  }
  if (!e.concept || e.concept.trim() === '') throw new RuleError('RN2', 'falta el concepto');
}

// ───────────────────────── Inicio de mes ─────────────────────────

export interface BudgetInput {
  /** Importes de los ingresos del mes (①). */
  incomes: readonly Cents[];
  /** Importes estimados de los gastos fijos del mes (②). */
  fixedExpenses: readonly Cents[];
  option: BudgetOption;
  /** ③, obligatorio y mayor que cero en opción B (RN6). En C se calcula. */
  plannedSaving?: Cents;
  /** Opción C: gasto previsto por semana. */
  weeklyPlan?: Cents;
  /** Opción C: semanas del mes Kakebo (4 o 5). */
  weeks?: number;
  /** Sobrante (positivo) o déficit (negativo) que llega del mes anterior (RN9). */
  carryover?: Cents;
  /** Dinero sacado de la hucha hacia este mes (decisión DOC2). */
  piggyWithdrawals?: readonly Cents[];
}

export interface Budget {
  income: Cents; // ①
  fixed: Cents; // ②
  plannedSaving: Cents; // ③ (0 en opción A)
  carryover: Cents;
  fromPiggy: Cents;
  available: Cents; // ④
}

/** Comprueba ③ en opción B: mayor que cero y no superior a ① − ② (RN6). */
export function validatePlannedSaving(income: Cents, fixed: Cents, plannedSaving?: Cents): void {
  if (plannedSaving === undefined || plannedSaving <= 0) {
    throw new RuleError('RN6', 'en la opción B el ahorro previo debe ser mayor que cero');
  }
  assertCents(plannedSaving);
  if (plannedSaving > income - fixed) {
    throw new RuleError('RN6', 'el ahorro previo no puede superar ingresos menos gastos fijos');
  }
}

/**
 * Opción C: ③ = ① − ② − gasto semanal previsto × semanas.
 * El gasto semanal debe ser mayor que cero y, multiplicado por las semanas,
 * no puede superar ① − ② (③ nunca negativo).
 */
export function plannedSavingFromWeekly(
  income: Cents,
  fixed: Cents,
  weeklyPlan?: Cents,
  weeks?: number,
): Cents {
  if (weeks !== 4 && weeks !== 5) throw new RuleError('RN20', 'el mes debe tener 4 o 5 semanas');
  if (weeklyPlan === undefined || weeklyPlan <= 0) {
    throw new RuleError('RN20', 'en la opción C el gasto semanal previsto debe ser mayor que cero');
  }
  assertCents(weeklyPlan);
  const saving = income - fixed - weeklyPlan * weeks;
  if (saving < 0) {
    throw new RuleError('RN20', 'el gasto semanal previsto por las semanas del mes supera ingresos menos gastos fijos');
  }
  return saving;
}

export function computeBudget(input: BudgetInput): Budget {
  const income = sum(input.incomes);
  const fixed = sum(input.fixedExpenses);
  const carryover = assertCents(input.carryover ?? 0);
  const fromPiggy = sum(input.piggyWithdrawals ?? []);
  let plannedSaving = 0;
  if (input.option === 'B') {
    validatePlannedSaving(income, fixed, input.plannedSaving);
    plannedSaving = input.plannedSaving!;
  } else if (input.option === 'C') {
    plannedSaving = plannedSavingFromWeekly(income, fixed, input.weeklyPlan, input.weeks);
  }
  const available = income - fixed - plannedSaving + carryover + fromPiggy;
  return { income, fixed, plannedSaving, carryover, fromPiggy, available };
}

// ───────────────────────── Día y semana ─────────────────────────

export type CategoryTotals = Record<Category, Cents>;

export function emptyCategoryTotals(): CategoryTotals {
  return { supervivencia: 0, ocio: 0, cultura: 0, extras: 0 };
}

export function dayTotal(expenses: readonly Expense[], date: LocalDate): Cents {
  return sum(expenses.filter((e) => e.date === date).map((e) => e.amount));
}

export function totalBetween(expenses: readonly Expense[], start: LocalDate, end: LocalDate): Cents {
  return sum(expenses.filter((e) => isWithin(e.date, start, end)).map((e) => e.amount));
}

export function categoryTotalsBetween(
  expenses: readonly Expense[],
  start: LocalDate,
  end: LocalDate,
): CategoryTotals {
  const totals = emptyCategoryTotals();
  for (const e of expenses) {
    if (isWithin(e.date, start, end)) totals[e.category] += assertCents(e.amount);
  }
  return totals;
}

/** Totales por concepto (para el seguimiento de conceptos vigilados, RN11). */
export function conceptTotalsBetween(
  expenses: readonly Expense[],
  start: LocalDate,
  end: LocalDate,
): Map<string, Cents> {
  const totals = new Map<string, Cents>();
  for (const e of expenses) {
    if (isWithin(e.date, start, end)) totals.set(e.concept, (totals.get(e.concept) ?? 0) + e.amount);
  }
  return totals;
}

export interface PiggyWithdrawal {
  date: LocalDate;
  amount: Cents;
}

export interface WeekSummary {
  index: number;
  start: LocalDate;
  end: LocalDate;
  /** Dinero disponible al empezar la semana (incluye lo sacado de la hucha en ella). */
  wallet: Cents;
  spent: Cents;
  byCategory: CategoryTotals;
  /** Lo que queda de la semana = monedero − gastado. */
  remaining: Cents;
}

/**
 * Monedero semanal (F3.5).
 * Semana 1 = ④ sin la hucha. Cada semana siguiente = monedero anterior − gastado.
 * Lo sacado de la hucha sube el monedero de la semana en que se saca, y las
 * siguientes lo arrastran (decisión DOC2).
 *
 * @param baseAvailable ④ sin incluir las salidas de la hucha.
 */
export function weeklyWallets(
  month: KakeboMonth,
  baseAvailable: Cents,
  expenses: readonly Expense[],
  piggyWithdrawals: readonly PiggyWithdrawal[] = [],
): WeekSummary[] {
  const result: WeekSummary[] = [];
  let carry = assertCents(baseAvailable);
  for (const w of month.weeks) {
    const fromPiggy = sum(
      piggyWithdrawals.filter((p) => isWithin(p.date, w.start, w.end)).map((p) => p.amount),
    );
    const wallet = carry + fromPiggy;
    const spent = totalBetween(expenses, w.start, w.end);
    result.push({
      index: w.index,
      start: w.start,
      end: w.end,
      wallet,
      spent,
      byCategory: categoryTotalsBetween(expenses, w.start, w.end),
      remaining: wallet - spent,
    });
    carry = wallet - spent;
  }
  return result;
}

// ───────────────────────── Cierre de mes ─────────────────────────

export interface MonthResult {
  weeks: WeekSummary[];
  /** ⑤ */
  spent: Cents;
  byCategory: CategoryTotals;
  /** ④ − ⑤: positivo = sobrante, negativo = déficit. */
  balance: Cents;
}

export function computeMonthResult(
  month: KakeboMonth,
  budget: Budget,
  expenses: readonly Expense[],
  piggyWithdrawals: readonly PiggyWithdrawal[] = [],
): MonthResult {
  const weeks = weeklyWallets(month, budget.available - budget.fromPiggy, expenses, piggyWithdrawals);
  const spentByWeeks = sum(weeks.map((w) => w.spent));
  const byCategory = categoryTotalsBetween(expenses, month.start, month.end);
  const spentByCategory = sum(CATEGORIES.map((c) => byCategory[c]));
  if (spentByWeeks !== spentByCategory) {
    // Comprobación interna: no debería ocurrir nunca.
    throw new Error(`⑤ no cuadra: semanas ${spentByWeeks} ≠ categorías ${spentByCategory}`);
  }
  return { weeks, spent: spentByWeeks, byCategory, balance: budget.available - spentByWeeks };
}

// ───────────────────── Destino del saldo (cierre) ─────────────────────

export type SurplusDestination = 'ahorro' | 'mes_siguiente' | 'hucha';
export type DeficitDestination = 'cubrir_con_ahorro' | 'restar_del_siguiente' | 'solo_anotar';
export type Destination = SurplusDestination | DeficitDestination;

export interface DestinationPart {
  destination: Destination;
  /** Siempre positivo; en un déficit, la parte del déficit que se trata así. */
  amount: Cents;
}

const SURPLUS: readonly Destination[] = ['ahorro', 'mes_siguiente', 'hucha'];
const DEFICIT: readonly Destination[] = ['cubrir_con_ahorro', 'restar_del_siguiente', 'solo_anotar'];

/** El reparto debe sumar exactamente el saldo (RN17, CA-M7). */
export function validateDistribution(balance: Cents, parts: readonly DestinationPart[]): void {
  const allowed = balance >= 0 ? SURPLUS : DEFICIT;
  for (const p of parts) {
    if (!allowed.includes(p.destination)) {
      throw new RuleError('RN17', `destino no válido para un ${balance >= 0 ? 'sobrante' : 'déficit'}: ${p.destination}`);
    }
    assertPositive(p.amount, 'parte del reparto');
  }
  const total = sum(parts.map((p) => p.amount));
  if (total !== Math.abs(balance)) {
    throw new RuleError('RN17', 'el reparto no suma exactamente el saldo');
  }
}

function partTotal(parts: readonly DestinationPart[], d: Destination): Cents {
  return sum(parts.filter((p) => p.destination === d).map((p) => p.amount));
}

/** Arrastre que recibe el mes siguiente (RN9): sobrante enviado − déficit restado. */
export function carryoverToNextMonth(parts: readonly DestinationPart[]): Cents {
  return partTotal(parts, 'mes_siguiente') - partTotal(parts, 'restar_del_siguiente');
}

/** Lo que entra en la hucha desde el cierre. */
export function piggyDepositFromClosing(parts: readonly DestinationPart[]): Cents {
  return partTotal(parts, 'hucha');
}

// ───────────────────────── Ahorro del mes ─────────────────────────

export interface SavingsInput {
  option: BudgetOption;
  plannedSaving?: Cents;
  distribution: readonly DestinationPart[];
  /** Diferencias de facturas que salieron más baratas de lo estimado (RN15). */
  billSavings?: readonly Cents[];
  /** Ingresos inesperados enviados al ahorro en este mes (DOC1). */
  unexpectedToSavings?: readonly Cents[];
}

/**
 * Ahorro del mes:
 *  A: parte del saldo al ahorro. B y C: ③ + parte del saldo al ahorro.
 *  + diferencias de factura menores + ingresos inesperados al ahorro
 *  − déficit cubierto con ahorro. El saldo pasado al mes siguiente y la hucha
 *  no son ahorro.
 */
export function monthSavings(input: SavingsInput): Cents {
  const base = input.option === 'A' ? 0 : assertCents(input.plannedSaving ?? 0);
  return (
    base +
    partTotal(input.distribution, 'ahorro') +
    sum(input.billSavings ?? []) +
    sum(input.unexpectedToSavings ?? []) -
    partTotal(input.distribution, 'cubrir_con_ahorro')
  );
}

// ───────────────────── Factura real distinta (RN15) ─────────────────────

export type BillAdjustment =
  | { kind: 'igual' }
  | { kind: 'mayor'; extraExpense: Cents }
  | { kind: 'menor'; toSavings: Cents };

/**
 * Factura real frente a estimada. Si es mayor, la diferencia se apunta sola
 * como gasto del diario en Extras, «Diferencia de factura». Si es menor, la
 * diferencia suma al ahorro del mes. ② y ④ no cambian.
 */
export function billAdjustment(estimated: Cents, real: Cents): BillAdjustment {
  assertPositive(estimated, 'importe estimado');
  assertPositive(real, 'importe real');
  if (real > estimated) return { kind: 'mayor', extraExpense: real - estimated };
  if (real < estimated) return { kind: 'menor', toSavings: estimated - real };
  return { kind: 'igual' };
}

export const BILL_DIFFERENCE_CONCEPT = 'Diferencia de factura';

export function billDifferenceExpense(date: LocalDate, estimated: Cents, real: Cents): Expense | null {
  const adj = billAdjustment(estimated, real);
  if (adj.kind !== 'mayor') return null;
  return { date, amount: adj.extraExpense, category: 'extras', concept: BILL_DIFFERENCE_CONCEPT };
}

// ───────────────────────── Hucha (RN18) ─────────────────────────

export interface PiggyMovement {
  /** Positivo si entra, negativo si sale. */
  amount: Cents;
}

export function piggyBalance(movements: readonly PiggyMovement[]): Cents {
  return sum(movements.map((m) => m.amount));
}

/** No se puede sacar más que el saldo de la hucha (CA-C9). */
export function validatePiggyWithdrawal(movements: readonly PiggyMovement[], amount: Cents): void {
  assertPositive(amount, 'importe a sacar');
  if (amount > piggyBalance(movements)) {
    throw new RuleError('RN18', 'no se puede sacar más que el saldo de la hucha');
  }
}
