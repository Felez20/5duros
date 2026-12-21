import { describe, expect, it } from 'vitest';
import { parseEuros, formatEuros, sum } from '../src/core/money';
import {
  billAdjustment,
  billDifferenceExpense,
  carryoverToNextMonth,
  computeBudget,
  computeMonthResult,
  monthSavings,
  piggyBalance,
  piggyDepositFromClosing,
  validateDistribution,
  validateExpense,
  validatePiggyWithdrawal,
  weeklyWallets,
} from '../src/core/month';
import { categoryPercentages, hundredSlices, yearCategoryTotals } from '../src/core/year';
import { FIXED, INCOMES, MONTH, eur, referenceExpenses } from './fixtures';

const budgetA = () => computeBudget({ incomes: INCOMES, fixedExpenses: FIXED, option: 'A' });
const budgetB = () =>
  computeBudget({ incomes: INCOMES, fixedExpenses: FIXED, option: 'B', plannedSaving: eur(80) });

describe('Prueba de referencia del método (CA-C)', () => {
  it('CA-C1: ① = 1.250,00 € y ② = 577,00 €', () => {
    const b = budgetA();
    expect(formatEuros(b.income)).toBe('1.250,00 €');
    expect(formatEuros(b.fixed)).toBe('577,00 €');
  });

  it('CA-C2: ④ = 673,00 € en A y 593,00 € en B con ③ = 80 €', () => {
    expect(budgetA().available).toBe(eur(673));
    expect(budgetB().available).toBe(eur(593));
  });

  it('CA-C3: ⑤ = 571,00 €, igual por semanas y por categorías', () => {
    const r = computeMonthResult(MONTH, budgetA(), referenceExpenses());
    expect(MONTH.weeks).toHaveLength(5);
    expect(r.weeks.map((w) => w.spent)).toEqual([212, 78, 92, 89, 100].map(eur));
    expect(r.byCategory).toEqual({
      supervivencia: eur(259),
      ocio: eur(176),
      cultura: eur(95),
      extras: eur(41),
    });
    expect(r.spent).toBe(eur(571));
  });

  it('CA-C4: saldo A = 102 €, saldo B = 22 €, ahorro B con todo el saldo al ahorro = 102 €', () => {
    const rA = computeMonthResult(MONTH, budgetA(), referenceExpenses());
    const rB = computeMonthResult(MONTH, budgetB(), referenceExpenses());
    expect(rA.balance).toBe(eur(102));
    expect(rB.balance).toBe(eur(22));
    const dist = [{ destination: 'ahorro' as const, amount: rB.balance }];
    validateDistribution(rB.balance, dist);
    expect(monthSavings({ option: 'B', plannedSaving: eur(80), distribution: dist })).toBe(eur(102));
    expect(
      monthSavings({ option: 'A', distribution: [{ destination: 'ahorro', amount: rA.balance }] }),
    ).toBe(eur(102));
  });

  it('CA-C5: monedero de la semana 2 en A = 673 − 212 = 461,00 €', () => {
    const w = weeklyWallets(MONTH, budgetA().available, referenceExpenses());
    expect(w[0].wallet).toBe(eur(673));
    expect(w[1].wallet).toBe(eur(461));
    expect(formatEuros(w[1].wallet)).toBe('461,00 €');
    expect(w[4].remaining).toBe(eur(102));
  });

  it('CA-C6: 0,10 + 0,20 = 0,30 € exactos; mil gastos de 0,01 € = 10,00 €', () => {
    expect(formatEuros(sum([parseEuros('0,10'), parseEuros('0,20')]))).toBe('0,30 €');
    expect(formatEuros(sum(Array(1000).fill(parseEuros('0,01'))))).toBe('10,00 €');
  });

  it('CA-C7: 9.000 € de 18.000 € en Supervivencia = 50,0 %', () => {
    const p = categoryPercentages({
      supervivencia: eur(9000),
      ocio: eur(4500),
      cultura: eur(3000),
      extras: eur(1500),
    });
    expect(p.supervivencia).toBe('50,0 %');
    expect(p.ocio).toBe('25,0 %');
    expect(p.cultura).toBe('16,7 %');
    expect(p.extras).toBe('8,3 %');
  });

  it('CA-C8: las 100 porciones suman siempre 100', () => {
    const cases = [
      { supervivencia: 1, ocio: 1, cultura: 1, extras: 0 },
      { supervivencia: eur(259), ocio: eur(176), cultura: eur(95), extras: eur(41) },
      { supervivencia: 7, ocio: 0, cultura: 0, extras: 0 },
      { supervivencia: 333, ocio: 333, cultura: 333, extras: 1 },
    ];
    for (const c of cases) {
      const s = hundredSlices(c);
      expect(Object.values(s).reduce((a, b) => a + b, 0)).toBe(100);
    }
    const tres = hundredSlices(cases[0]);
    expect(tres.extras).toBe(0);
    expect([tres.supervivencia, tres.ocio, tres.cultura].sort()).toEqual([33, 33, 34]);
    // Pseudoaleatorio con semilla fija
    let seed = 42;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed % 100000);
    for (let i = 0; i < 500; i++) {
      const s = hundredSlices({ supervivencia: rnd(), ocio: rnd(), cultura: rnd(), extras: rnd() });
      expect(Object.values(s).reduce((a, b) => a + b, 0)).toBe(100);
    }
  });

  it('CA-C9: arrastre y hucha', () => {
    const base = budgetA().available;
    const conSobrante = computeBudget({
      incomes: INCOMES,
      fixedExpenses: FIXED,
      option: 'A',
      carryover: carryoverToNextMonth([{ destination: 'mes_siguiente', amount: eur(20) }]),
    });
    expect(conSobrante.available).toBe(base + eur(20));

    const conDeficit = computeBudget({
      incomes: INCOMES,
      fixedExpenses: FIXED,
      option: 'A',
      carryover: carryoverToNextMonth([{ destination: 'restar_del_siguiente', amount: eur(30) }]),
    });
    expect(conDeficit.available).toBe(base - eur(30));

    // Hucha con 120 €: se sacan 50 € el miércoles de la semana 3.
    const hucha = [{ amount: eur(120) }];
    validatePiggyWithdrawal(hucha, eur(50));
    expect(() => validatePiggyWithdrawal(hucha, eur(121))).toThrow(/RN18/);
    const salida = { date: MONTH.weeks[2].start.replace(/\d\d$/, (d) => String(Number(d) + 2).padStart(2, '0')), amount: eur(50) };
    const conHucha = computeBudget({
      incomes: INCOMES,
      fixedExpenses: FIXED,
      option: 'A',
      piggyWithdrawals: [salida.amount],
    });
    expect(conHucha.available).toBe(base + eur(50));
    const sin = weeklyWallets(MONTH, base, referenceExpenses());
    const con = computeMonthResult(MONTH, conHucha, referenceExpenses(), [salida]).weeks;
    expect(con[0].wallet).toBe(sin[0].wallet);
    expect(con[1].wallet).toBe(sin[1].wallet);
    expect(con[2].wallet).toBe(sin[2].wallet + eur(50));
    expect(con[3].wallet).toBe(sin[3].wallet + eur(50));
    // No cambia el ahorro
    expect(monthSavings({ option: 'A', distribution: [] })).toBe(0);
    expect(piggyBalance([...hucha, { amount: -eur(50) }])).toBe(eur(70));
  });

  it('CA-C10: el ahorro suma facturas menores e ingresos inesperados y resta déficits cubiertos', () => {
    expect(
      monthSavings({
        option: 'B',
        plannedSaving: eur(80),
        distribution: [],
        billSavings: [eur(5), eur(2.5)],
        unexpectedToSavings: [eur(100)],
      }),
    ).toBe(eur(187.5));
    expect(
      monthSavings({
        option: 'B',
        plannedSaving: eur(80),
        distribution: [{ destination: 'cubrir_con_ahorro', amount: eur(30) }],
      }),
    ).toBe(eur(50));
  });
});

describe('Reglas de validación', () => {
  it('RN2 / CA-R2: un gasto necesita importe mayor que cero y concepto', () => {
    const ok = { date: '2027-03-02', amount: 150, category: 'ocio' as const, concept: 'Café' };
    expect(() => validateExpense(ok)).not.toThrow();
    expect(() => validateExpense({ ...ok, amount: 0 })).toThrow(/RN2/);
    expect(() => validateExpense({ ...ok, amount: -5 })).toThrow(/RN2/);
    expect(() => validateExpense({ ...ok, concept: '  ' })).toThrow(/RN2/);
    expect(() => validateExpense({ ...ok, date: undefined })).toThrow(/RN2/);
  });

  it('RN6 / CA-M3: en B, ③ > 0 y ≤ ① − ②', () => {
    const b = (s?: number) =>
      computeBudget({ incomes: INCOMES, fixedExpenses: FIXED, option: 'B', plannedSaving: s });
    expect(() => b(0)).toThrow(/RN6/);
    expect(() => b(undefined)).toThrow(/RN6/);
    expect(() => b(eur(673.01))).toThrow(/RN6/);
    expect(b(eur(673)).available).toBe(0);
  });

  it('RN17 / CA-M7: el reparto debe sumar exactamente el saldo', () => {
    expect(() =>
      validateDistribution(eur(102), [
        { destination: 'ahorro', amount: eur(50) },
        { destination: 'mes_siguiente', amount: eur(30) },
        { destination: 'hucha', amount: eur(22) },
      ]),
    ).not.toThrow();
    expect(() =>
      validateDistribution(eur(102), [{ destination: 'ahorro', amount: eur(101.99) }]),
    ).toThrow(/RN17/);
    expect(() =>
      validateDistribution(eur(102), [{ destination: 'cubrir_con_ahorro', amount: eur(102) }]),
    ).toThrow(/RN17/);
    expect(() =>
      validateDistribution(-eur(40), [
        { destination: 'cubrir_con_ahorro', amount: eur(10) },
        { destination: 'restar_del_siguiente', amount: eur(30) },
      ]),
    ).not.toThrow();
    expect(
      piggyDepositFromClosing([
        { destination: 'ahorro', amount: eur(50) },
        { destination: 'hucha', amount: eur(22) },
      ]),
    ).toBe(eur(22));
  });

  it('RN15 / CA-M5: factura real mayor o menor', () => {
    expect(billAdjustment(eur(40), eur(52.3))).toEqual({ kind: 'mayor', extraExpense: eur(12.3) });
    expect(billAdjustment(eur(40), eur(35))).toEqual({ kind: 'menor', toSavings: eur(5) });
    expect(billAdjustment(eur(40), eur(40))).toEqual({ kind: 'igual' });
    expect(billDifferenceExpense('2027-03-10', eur(40), eur(52.3))).toEqual({
      date: '2027-03-10',
      amount: eur(12.3),
      category: 'extras',
      concept: 'Diferencia de factura',
    });
    expect(billDifferenceExpense('2027-03-10', eur(40), eur(35))).toBeNull();
  });

  it('Recuento anual: suma los meses por categoría', () => {
    const m = { supervivencia: 100, ocio: 50, cultura: 25, extras: 5 };
    expect(yearCategoryTotals([m, m, m])).toEqual({
      supervivencia: 300,
      ocio: 150,
      cultura: 75,
      extras: 15,
    });
  });
});

describe('Importes: lectura y formato', () => {
  it('lee lo que se escribe en el teclado', () => {
    expect(parseEuros('12')).toBe(1200);
    expect(parseEuros('12,5')).toBe(1250);
    expect(parseEuros('12,50 €')).toBe(1250);
    expect(parseEuros('1.234,56')).toBe(123456);
    expect(parseEuros('12.50')).toBe(1250);
    expect(parseEuros('1.234')).toBe(123400);
    expect(parseEuros(',99')).toBe(99);
    expect(() => parseEuros('12,345')).toThrow();
    expect(() => parseEuros('abc')).toThrow();
    expect(() => parseEuros('')).toThrow();
  });

  it('CA-A6: formato 1.234,56 € y redondeo de visualización', () => {
    expect(formatEuros(123456)).toBe('1.234,56 €');
    expect(formatEuros(5)).toBe('0,05 €');
    expect(formatEuros(-3000)).toBe('−30,00 €');
    expect(formatEuros(123456789)).toBe('1.234.567,89 €');
    expect(formatEuros(123456, { rounded: true })).toBe('1.235 €');
    expect(formatEuros(123449, { rounded: true })).toBe('1.234 €');
  });
});
