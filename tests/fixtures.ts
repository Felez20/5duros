/**
 * Mes de prueba con las cifras de referencia del método (BUSINESS_RULES,
 * «Prueba de referencia»). El reparto de cada gasto entre días es inventado;
 * solo se respetan los totales por semana (212, 78, 92, 89, 100 €) y por
 * categoría (259, 176, 95, 41 €).
 */
import { kakeboMonth } from '../src/core/calendar';
import type { Category, Expense } from '../src/core/month';

export const eur = (n: number) => Math.round(n * 100);

export const INCOMES = [eur(1050), eur(200)];
export const FIXED = [280, 25, 20, 50, 13, 40, 9, 80, 20, 40].map(eur);

/** Marzo de 2027 tiene 5 semanas (1/3 a 4/4). */
export const MONTH = kakeboMonth(2027, 3);

// Euros por semana (filas) y categoría (columnas).
const GRID: [number, number, number, number][] = [
  [100, 60, 40, 12], // 212
  [40, 20, 10, 8], // 78
  [40, 30, 15, 7], // 92
  [39, 30, 10, 10], // 89
  [40, 36, 20, 4], // 100
];
const CATS: Category[] = ['supervivencia', 'ocio', 'cultura', 'extras'];

/** Cada importe de la cuadrícula se parte en dos gastos en días distintos. */
export function referenceExpenses(): Expense[] {
  const out: Expense[] = [];
  MONTH.weeks.forEach((w, wi) => {
    GRID[wi].forEach((euros, ci) => {
      const cents = eur(euros);
      const first = Math.floor(cents / 3);
      const [y, m, d] = w.start.split('-').map(Number);
      const day = (offset: number) =>
        new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
      out.push({ date: day(ci), amount: first, category: CATS[ci], concept: `c${ci}a` });
      out.push({ date: day(ci + 2), amount: cents - first, category: CATS[ci], concept: `c${ci}b` });
    });
  });
  return out;
}
