/**
 * Calendario Kakebo (BUSINESS_RULES, «Periodos»).
 *
 * - Cada mes Kakebo empieza el primer lunes del mes natural (M0) y está formado
 *   por semanas completas de lunes a domingo; tiene 4 o 5 semanas.
 * - Los días de un mes natural anteriores a su primer lunes pertenecen a la
 *   última semana del mes Kakebo anterior (RP1).
 * - El año Kakebo va del primer lunes de enero al domingo anterior al primer
 *   lunes de enero siguiente (52 o 53 semanas).
 * - Las fechas son fechas locales de España (RP4), sin hora: «AAAA-MM-DD».
 */

/** Fecha local en formato AAAA-MM-DD. */
export type LocalDate = string;

export interface MonthRef {
  year: number;
  /** 1 = enero … 12 = diciembre */
  month: number;
}

export interface Week {
  /** 1 a 5 dentro del mes Kakebo */
  index: number;
  start: LocalDate;
  end: LocalDate;
}

export interface KakeboMonth extends MonthRef {
  start: LocalDate;
  end: LocalDate;
  weeks: Week[];
}

export interface KakeboYear {
  year: number;
  start: LocalDate;
  end: LocalDate;
  weeks: number;
}

const DAY_MS = 86_400_000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function toUtc(date: LocalDate): number {
  const m = DATE_RE.exec(date);
  if (!m) throw new Error(`fecha no válida: ${date}`);
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (fromUtc(t) !== date) throw new Error(`fecha no válida: ${date}`);
  return t;
}

function fromUtc(t: number): LocalDate {
  return new Date(t).toISOString().slice(0, 10);
}

export function makeDate(year: number, month: number, day: number): LocalDate {
  return fromUtc(Date.UTC(year, month - 1, day));
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

/** Diferencia en días entre dos fechas (b − a). */
export function daysBetween(a: LocalDate, b: LocalDate): number {
  return Math.round((toUtc(b) - toUtc(a)) / DAY_MS);
}

/** Día de la semana ISO: 1 = lunes … 7 = domingo. */
export function isoWeekday(date: LocalDate): number {
  const d = new Date(toUtc(date)).getUTCDay();
  return d === 0 ? 7 : d;
}

/** Lunes de la semana a la que pertenece una fecha. */
export function mondayOf(date: LocalDate): LocalDate {
  return addDays(date, 1 - isoWeekday(date));
}

export function compareDates(a: LocalDate, b: LocalDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function isWithin(date: LocalDate, start: LocalDate, end: LocalDate): boolean {
  return date >= start && date <= end;
}

function nextMonthRef({ year, month }: MonthRef): MonthRef {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}

export function previousMonthRef({ year, month }: MonthRef): MonthRef {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

export function followingMonthRef(ref: MonthRef): MonthRef {
  return nextMonthRef(ref);
}

/** Primer lunes de un mes natural. */
export function firstMonday(year: number, month: number): LocalDate {
  const first = makeDate(year, month, 1);
  const offset = (8 - isoWeekday(first)) % 7;
  return addDays(first, offset);
}

/** Mes Kakebo completo, con sus semanas. */
export function kakeboMonth(year: number, month: number): KakeboMonth {
  const start = firstMonday(year, month);
  const next = nextMonthRef({ year, month });
  const end = addDays(firstMonday(next.year, next.month), -1);
  const count = (daysBetween(start, end) + 1) / 7;
  const weeks: Week[] = [];
  for (let i = 0; i < count; i++) {
    const ws = addDays(start, i * 7);
    weeks.push({ index: i + 1, start: ws, end: addDays(ws, 6) });
  }
  return { year, month, start, end, weeks };
}

/** Mes Kakebo al que pertenece una fecha (RP1). */
export function monthOfDate(date: LocalDate): MonthRef {
  const [y, m] = date.split('-').map(Number);
  if (date >= firstMonday(y, m)) return { year: y, month: m };
  return previousMonthRef({ year: y, month: m });
}

/** Semana Kakebo (dentro de su mes) a la que pertenece una fecha. */
export function weekOfDate(date: LocalDate): { month: KakeboMonth; week: Week } {
  const ref = monthOfDate(date);
  const month = kakeboMonth(ref.year, ref.month);
  const week = month.weeks.find((w) => isWithin(date, w.start, w.end));
  if (!week) throw new Error(`fecha fuera de su mes: ${date}`);
  return { month, week };
}

/** Año Kakebo: del primer lunes de enero al domingo anterior al del año siguiente. */
export function kakeboYear(year: number): KakeboYear {
  const start = firstMonday(year, 1);
  const end = addDays(firstMonday(year + 1, 1), -1);
  return { year, start, end, weeks: (daysBetween(start, end) + 1) / 7 };
}

/** Año Kakebo al que pertenece una fecha. */
export function yearOfDate(date: LocalDate): number {
  return monthOfDate(date).year;
}

/**
 * Fecha de hoy en España (RP4), sea cual sea la zona horaria del dispositivo.
 * Así una semana se cierra el domingo a medianoche, hora de Madrid, también en
 * el cambio de hora (CA-P6).
 */
export function todayInMadrid(now: Date = new Date()): LocalDate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Primer mes que puede usar alguien que empieza el día `date` (RN16):
 * el próximo primer lunes de mes. Si hoy es primer lunes, empieza hoy.
 */
export function firstUsableMonth(date: LocalDate): KakeboMonth {
  const [y, m] = date.split('-').map(Number);
  if (date <= firstMonday(y, m)) return kakeboMonth(y, m);
  const next = nextMonthRef({ year: y, month: m });
  return kakeboMonth(next.year, next.month);
}

/** Formato español de fecha corta: 4/1/2027 (CA-A6). */
export function formatDate(date: LocalDate): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${d}/${m}/${y}`;
}
