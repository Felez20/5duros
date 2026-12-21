/**
 * Recuento anual (F7.3): gasto variable por categoría, porcentajes y gráfico
 * de 100 porciones. Solo cuenta el gasto variable, no fijos ni ingresos.
 */
import { type Cents, sum } from './money';
import { CATEGORIES, type Category, type CategoryTotals, emptyCategoryTotals } from './month';

export function yearCategoryTotals(months: readonly CategoryTotals[]): CategoryTotals {
  const totals = emptyCategoryTotals();
  for (const m of months) for (const c of CATEGORIES) totals[c] += m[c];
  return totals;
}

/** Ahorro anual = suma del ahorro de los meses (sin meta, DS22). */
export function yearSavings(monthSavings: readonly Cents[]): Cents {
  return sum(monthSavings);
}

/**
 * Porcentaje de cada categoría con un decimal, como texto «50,0 %».
 * Se calcula con enteros (décimas de punto, redondeo a la mitad hacia arriba).
 */
export function categoryPercentages(totals: CategoryTotals): Record<Category, string> {
  const all = sum(CATEGORIES.map((c) => totals[c]));
  const out = {} as Record<Category, string>;
  for (const c of CATEGORIES) {
    const tenths = all === 0 ? 0 : Math.floor((totals[c] * 2000 + all) / (2 * all));
    out[c] = `${Math.floor(tenths / 10)},${tenths % 10} %`;
  }
  return out;
}

/**
 * Gráfico de 100 porciones: se redondea hacia abajo y las porciones que faltan
 * se dan a las categorías con mayor resto, para que siempre sumen 100 (CA-C8).
 * Con un año sin gastos todas las categorías tienen 0 porciones.
 */
export function hundredSlices(totals: CategoryTotals): Record<Category, number> {
  const all = sum(CATEGORIES.map((c) => totals[c]));
  const slices = { supervivencia: 0, ocio: 0, cultura: 0, extras: 0 } as Record<Category, number>;
  if (all === 0) return slices;
  const remainders: { c: Category; rest: number; order: number }[] = [];
  let assigned = 0;
  CATEGORIES.forEach((c, order) => {
    const scaled = totals[c] * 100;
    slices[c] = Math.floor(scaled / all);
    assigned += slices[c];
    remainders.push({ c, rest: scaled % all, order });
  });
  remainders.sort((a, b) => b.rest - a.rest || a.order - b.order);
  for (let i = 0; i < 100 - assigned; i++) slices[remainders[i].c] += 1;
  return slices;
}
