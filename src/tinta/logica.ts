/** Cálculos de pantalla del modo tinta, sin interfaz, para poder probarlos. */
import type { Cents } from '../core/money';
import type { Category } from '../core/month';
import type { Concepto, Gasto } from '../data/db';

export const MAX_IMPORTE: Cents = 99_999_99;

/** Una tecla del teclado de importe: cifras, «00» y borrar. Nunca pasa del máximo. */
export function pulsarTecla(c: Cents, k: string): Cents {
  const n = k === '⌫' ? Math.floor(c / 10) : k === '00' ? c * 100 : c * 10 + Number(k);
  return Number.isFinite(n) && n <= MAX_IMPORTE ? n : c;
}

export interface Pagina<T> { items: T[]; pagina: number; paginas: number }

/** Pasar página en lugar de desplazar (la tinta se ve mal al desplazar). */
export function paginar<T>(items: readonly T[], porPagina: number, pagina: number): Pagina<T> {
  const paginas = Math.max(1, Math.ceil(items.length / porPagina));
  const p = ((pagina % paginas) + paginas) % paginas;
  return { items: items.slice(p * porPagina, (p + 1) * porPagina), pagina: p, paginas };
}

/** Conceptos visibles de una categoría, en el orden de Ajustes; el elegido siempre se ve. */
export function conceptosDe(conceptos: readonly Concepto[], cat: Category, elegido: string | null = null): Concepto[] {
  return conceptos.filter((c) => c.ambito === cat && (!c.oculto || c.id === elegido));
}

/** Gastos de un día, en el orden en que se apuntaron. */
export function gastosDelDia(gastos: readonly Gasto[], fecha: string): Gasto[] {
  return gastos.filter((g) => g.fecha === fecha && !g.borrado).sort((a, b) => a.creado.localeCompare(b.creado));
}

/** Parte gastada del monedero, de 0 a 100, para la barra. */
export function porcentajeGastado(inicio: Cents | null, gastado: Cents): number {
  if (!inicio || inicio <= 0) return gastado > 0 ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((gastado / inicio) * 100)));
}
