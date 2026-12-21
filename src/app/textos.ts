/**
 * Textos de la interfaz. Todos en un solo sitio para añadir el catalán en la
 * iteración 5 (RNF8). Nombres y textos propios (RNF10).
 */
import type { Category } from '../core/month';
import type { ConceptScope } from '../data/db';

export const CATEGORIA: Record<Category, string> = {
  supervivencia: 'Supervivencia',
  ocio: 'Ocio y vicio',
  cultura: 'Cultura',
  extras: 'Extras',
};

export const AMBITO: Record<ConceptScope, string> = { ...CATEGORIA, fijo: 'Gastos fijos' };

export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
export const DIAS_CORTOS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function capital(s: string): string {
  return s.charAt(0).toLocaleUpperCase('es') + s.slice(1);
}

/** «jueves 24» */
export function diaCorto(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const wd = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return `${DIAS[wd]} ${d}`;
}

/** «21-27 dic» o «28 dic-3 ene» */
export function rangoCorto(start: string, end: string): string {
  const [, m1, d1] = start.split('-').map(Number);
  const [, m2, d2] = end.split('-').map(Number);
  const mes = (m: number) => MESES[m - 1].slice(0, 3);
  return m1 === m2 ? `${d1}-${d2} ${mes(m1)}` : `${d1} ${mes(m1)}-${d2} ${mes(m2)}`;
}
