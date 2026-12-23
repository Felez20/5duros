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
  /** Cuenta que lo creó (para ver quién apuntó qué en un Kakebo compartido). */
  autor?: string;
}

export type ConceptScope = Category | 'fijo';

export interface Concepto extends Synced {
  nombre: string;
  /** Nombre en catalán que pone el usuario (opcional; F10.2). Si falta, se ve «nombre» en los dos idiomas. */
  nombreCa?: string;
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

export type MesId = string; // «2027-01»
export type EstadoMes = 'borrador' | 'abierto' | 'cerrado';

export interface Mes extends Synced {
  /** id = «AAAA-MM» del mes Kakebo */
  year: number;
  month: number;
  estado: EstadoMes;
  opcion: 'A' | 'B' | 'C';
  /** ③ en opción B */
  ahorroPrevio: Cents | null;
  /** Gasto semanal previsto en opción C */
  gastoSemanal: Cents | null;
  /** Arrastre recibido del cierre anterior (RN9) */
  arrastre: Cents;
  paso: number;
}

export type OrigenIngreso = 'normal' | 'inesperado';
export type DestinoInesperado = 'mes_siguiente' | 'hucha' | 'ahorro';

export interface Ingreso extends Synced {
  mes_id: MesId;
  fecha: LocalDate;
  concepto: string;
  importe: Cents;
  origen: OrigenIngreso;
  destino: DestinoInesperado | null;
}

export interface GastoFijo extends Synced {
  mes_id: MesId;
  concepto_id: string;
  importe: Cents;
  tipo: 'invariable' | 'estimado';
  real: Cents | null;
  /** Gasto del diario creado por una factura mayor (RN15) */
  gasto_diferencia_id: string | null;
  compra_id: string | null;
  /** Previsión de imprevistos de la que viene (RN10); su nombre se muestra en lugar del concepto */
  imprevisto_id?: string | null;
  nombre?: string | null;
  /** Solo estimados: cada cuánto llega la factura (por defecto, mensual). */
  frecuencia?: FrecuenciaFijo;
  /** Solo estimados: cómo se propone el importe al preparar el mes (por defecto, media). */
  estimar?: EstimarFijo;
}

export type FrecuenciaFijo = 'mensual' | 'bimestral';
/** media3 = media de las 3 últimas facturas reales; mismo_mes = media del mismo mes de los últimos 3 años. */
export type EstimarFijo = 'media3' | 'mismo_mes';

/** Año Kakebo (F1.1, F7.5): compromiso firmado y cuestionario final. */
export interface Anio extends Synced {
  year: number;
  compromiso: { nombre: string; firmado: string | null };
  cuestionario: { respuestas: Record<string, string>; terminado: string | null };
}

/** Meta del año a corto o medio plazo (F1.3). */
export interface Meta extends Synced {
  anio: number;
  texto: string;
  plazo: 'corto' | 'medio';
  hecha: boolean;
}

/** Previsión de un gasto excepcional en un mes del año (F1.2, RN10). */
export interface Imprevisto extends Synced {
  anio: number;
  month: number;
  concepto: string;
  importe: Cents;
}

export interface ObjetivoPromesa extends Synced {
  mes_id: MesId;
  tipo: 'objetivo' | 'promesa';
  texto: string;
  cumplido: boolean;
}

export interface DiaMarcado extends Synced {
  mes_id: MesId;
  fecha: LocalDate;
  tipo: 'festivo' | 'vacaciones' | 'celebracion';
  texto: string;
}

export interface Nota extends Synced {
  mes_id: MesId;
  texto: string;
  esTarea: boolean;
  hecha: boolean;
}

export type Respuesta3 = 'si' | 'no' | 'casi';

export interface Cierre extends Synced {
  mes_id: MesId;
  saldo: Cents;
  reparto: { destination: string; amount: Cents }[];
  evaluacion: { objetivos: Respuesta3 | null; promesas: Respuesta3 | null; ahorro: 'si' | 'no' | null };
  reflexion: string;
  confirmado: boolean;
  /** Foto bloqueada de resultados (RN14) */
  foto: {
    ingresos: Cents; fijos: Cents; ahorroPrevio: Cents; disponible: Cents; gastado: Cents;
    semanas: Cents[]; categorias: Record<Category, Cents>; ahorroMes: Cents; opcion: 'A' | 'B' | 'C';
  } | null;
}

export interface MovimientoHucha extends Synced {
  fecha: LocalDate;
  importe: Cents;
  origen: 'cierre' | 'ingreso_inesperado' | 'salida';
  mes_id: MesId;
}

export interface CompraCredito extends Synced {
  fecha: LocalDate;
  tarjeta: string;
  concepto: string;
  diaCargo: LocalDate;
  interes: Cents;
  importe: Cents;
  estado: 'pendiente' | 'resuelta';
  resolucion: 'gasto' | 'fijo' | null;
  /** Mes en el que entra como gasto fijo, si se resolvió así */
  mes_destino: MesId | null;
}

export type Apariencia = 'auto' | 'claro' | 'oscuro';

export interface Ajustes {
  id: 'dispositivo';
  idioma: 'es' | 'ca';
  apariencia: Apariencia;
  redondeo: boolean;
  /** Ya no se usa desde la iteración 3 (se conserva para no romper datos guardados). */
  presupuestoPrueba: Cents | null;
  /** Modo de prueba: permite apuntar antes del primer lunes (RN16) y cerrar un mes antes de que acabe. */
  modoPrueba: boolean;
}

export class KakeboDB extends Dexie {
  conceptos!: Table<Concepto, string>;
  gastos!: Table<Gasto, string>;
  ajustes!: Table<Ajustes, string>;
  meses!: Table<Mes, string>;
  ingresos!: Table<Ingreso, string>;
  fijos!: Table<GastoFijo, string>;
  objetivos!: Table<ObjetivoPromesa, string>;
  dias!: Table<DiaMarcado, string>;
  notas!: Table<Nota, string>;
  cierres!: Table<Cierre, string>;
  hucha!: Table<MovimientoHucha, string>;
  compras!: Table<CompraCredito, string>;
  anios!: Table<Anio, string>;
  metas!: Table<Meta, string>;
  imprevistos!: Table<Imprevisto, string>;

  constructor(name = '5duros') {
    super(name);
    this.version(1).stores({
      conceptos: 'id, kakebo_id, ambito, modificado',
      gastos: 'id, kakebo_id, fecha, concepto_id, modificado',
      ajustes: 'id',
    });
    this.version(2).stores({
      meses: 'id',
      ingresos: 'id, mes_id',
      fijos: 'id, mes_id',
      objetivos: 'id, mes_id',
      dias: 'id, mes_id',
      notas: 'id, mes_id',
      cierres: 'id, mes_id',
      hucha: 'id, mes_id',
      compras: 'id, estado',
    });
    this.version(3).stores({
      anios: 'id',
      metas: 'id, anio',
      imprevistos: 'id, anio',
    });
  }
}

export const KAKEBO_ID = 'local';

export function nowIso(): string {
  return new Date().toISOString();
}

export function mesId(year: number, month: number): MesId {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function newId(): string {
  return crypto.randomUUID();
}
