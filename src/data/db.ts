/**
 * Base de datos local (IndexedDB a través de Dexie).
 * La app trabaja siempre contra ella; la sincronización con la nube llegará en
 * la iteración 4. Cada registro sigue DATA_MODEL: id único creado en el
 * dispositivo, fechas de creación y modificación y marca de borrado.
 */
import Dexie, { type Table } from 'dexie';
import type { Cents } from '../core/money';
import type { LocalDate } from '../core/calendar';
import type { Category } from '../core/month';

export interface Synced {
  id: string;
  kakebo_id: string;
  creado: string;
  modificado: string;
  borrado: boolean;
}

export type ConceptScope = Category | 'fijo';

export interface Concepto extends Synced {
  nombre: string;
  ambito: ConceptScope;
  orden: number;
  oculto: boolean;
  vigilado: boolean;
}

export type GastoOrigen = 'manual' | 'diferencia_factura' | 'cargo_credito';

export interface Gasto extends Synced {
  fecha: LocalDate;
  importe: Cents;
  categoria: Category;
  concepto_id: string;
  descripcion: string;
  origen: GastoOrigen;
}

export type Apariencia = 'auto' | 'claro' | 'oscuro';

export interface Ajustes {
  id: 'dispositivo';
  idioma: 'es' | 'ca';
  apariencia: Apariencia;
  redondeo: boolean;
  /** Solo iteración 2: presupuesto ④ provisional para probar el monedero. */
  presupuestoPrueba: Cents | null;
  /** Solo iteración 2: permite apuntar antes del primer lunes (RN16). */
  modoPrueba: boolean;
}

export class KakeboDB extends Dexie {
  conceptos!: Table<Concepto, string>;
  gastos!: Table<Gasto, string>;
  ajustes!: Table<Ajustes, string>;

  constructor(name = '5duros') {
    super(name);
    this.version(1).stores({
      conceptos: 'id, kakebo_id, ambito, modificado',
      gastos: 'id, kakebo_id, fecha, concepto_id, modificado',
      ajustes: 'id',
    });
  }
}

export const KAKEBO_ID = 'local';

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(): string {
  return crypto.randomUUID();
}
