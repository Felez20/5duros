import { describe, expect, it } from 'vitest';
import { computeBudget, computeMonthResult, monthSavings, weeklyWallets } from '../src/core/month';
import { FIXED, INCOMES, MONTH, eur, referenceExpenses } from './fixtures';

// Opción C (mejora propia, decisión de Miquel del 21/12/2026)
const budgetC = (weekly: number, extra: Partial<Parameters<typeof computeBudget>[0]> = {}) =>
  computeBudget({
    incomes: INCOMES,
    fixedExpenses: FIXED,
    option: 'C',
    weeklyPlan: eur(weekly),
    weeks: MONTH.weeks.length,
    ...extra,
  });

describe('Opción C: gasto semanal previsto', () => {
  it('100 €/semana en un mes de 5 semanas: ④ = 500 € y ③ previsto = 173 €', () => {
    const b = budgetC(100);
    expect(b.available).toBe(eur(500));
    expect(b.plannedSaving).toBe(eur(173));
  });

  it('el monedero se va restando semana a semana, como en A y B', () => {
    const w = weeklyWallets(MONTH, budgetC(100).available, referenceExpenses());
    expect(w.map((x) => x.wallet)).toEqual([500, 288, 210, 118, 29].map(eur));
  });

  it('gastando 571 €: saldo −71 € y, si se cubre con ahorro, ahorro real 102 €', () => {
    const b = budgetC(100);
    const r = computeMonthResult(MONTH, b, referenceExpenses());
    expect(r.balance).toBe(-eur(71));
    expect(
      monthSavings({
        option: 'C',
        plannedSaving: b.plannedSaving,
        distribution: [{ destination: 'cubrir_con_ahorro', amount: eur(71) }],
      }),
    ).toBe(eur(102));
  });

  it('con sobrante, el ahorro es ③ + lo que se envía al ahorro', () => {
    const b = budgetC(120); // ④ = 600, ③ = 73
    const r = computeMonthResult(MONTH, b, referenceExpenses());
    expect(r.balance).toBe(eur(29));
    expect(
      monthSavings({ option: 'C', plannedSaving: b.plannedSaving, distribution: [{ destination: 'ahorro', amount: r.balance }] }),
    ).toBe(eur(102));
  });

  it('el arrastre y la hucha se suman a ④, no cambian ③', () => {
    const b = budgetC(100, { carryover: eur(20), piggyWithdrawals: [eur(50)] });
    expect(b.plannedSaving).toBe(eur(173));
    expect(b.available).toBe(eur(570));
  });

  it('en un mes de 4 semanas multiplica por 4', () => {
    const b = budgetC(100, { weeks: 4 });
    expect(b.available).toBe(eur(400));
    expect(b.plannedSaving).toBe(eur(273));
  });

  it('valida el gasto semanal (RN20)', () => {
    expect(() => budgetC(0)).toThrow(/RN20/);
    expect(() => budgetC(134.61)).toThrow(/RN20/); // 134,61 × 5 = 673,05 > 673
    expect(budgetC(134.6).plannedSaving).toBe(0); // gastar todo es válido: ③ = 0
    expect(() => budgetC(100, { weeks: 3 })).toThrow(/RN20/);
  });
});
