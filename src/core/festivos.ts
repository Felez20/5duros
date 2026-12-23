/**
 * Festivos de Barcelona (adaptación digital, no está en el libro).
 * 12 festivos de Cataluña y 2 locales de Barcelona. Los años de OFICIALES
 * están revisados con el calendario oficial publicado; los demás se calculan
 * con las reglas de siempre y se muestran como «previsto». Cuando un festivo
 * cae en domingo, no cuenta (así lo hace el calendario de Cataluña de 2027).
 */
import { addDays, isoWeekday, type LocalDate } from './calendar';

export interface Festivo {
  fecha: LocalDate;
  nombre: string;
  local: boolean;
  /** true = comprobado con el calendario oficial de ese año */
  oficial: boolean;
}

/** Años comprobados con el calendario oficial (Generalitat y Ayuntamiento de Barcelona). */
export const OFICIALES: Record<number, string> = {
  // https://beteve.cat/economia/calendari-laboral-2027-catalunya-barcelona-festius-ponts/
  2027: 'Calendario laboral de Cataluña y fiestas locales de Barcelona de 2027',
};

const dos = (n: number) => String(n).padStart(2, '0');

/** Domingo de Pascua (algoritmo gregoriano anónimo, de Meeus/Jones/Butcher). */
export function domingoDePascua(year: number): LocalDate {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${dos(month)}-${dos(day)}`;
}

/** Festivos de Barcelona de un año, por fecha. Antes de 2027 no hay (la app empieza en enero de 2027). */
export function festivosBarcelona(year: number): Festivo[] {
  if (year < 2027) return [];
  const pascua = domingoDePascua(year);
  const fijo = (md: string, nombre: string, local = false) => ({ fecha: `${year}-${md}`, nombre, local });
  const lista = [
    fijo('01-01', 'Año Nuevo'),
    fijo('01-06', 'Reyes'),
    { fecha: addDays(pascua, -2), nombre: 'Viernes Santo', local: false },
    { fecha: addDays(pascua, 1), nombre: 'Lunes de Pascua', local: false },
    fijo('05-01', 'Fiesta del Trabajo'),
    { fecha: addDays(pascua, 50), nombre: 'Segunda Pascua', local: true },
    fijo('06-24', 'Sant Joan'),
    fijo('08-15', 'Asunción'),
    fijo('09-11', 'Diada Nacional de Cataluña'),
    fijo('09-24', 'La Mercè', true),
    fijo('10-12', 'Fiesta Nacional de España'),
    fijo('11-01', 'Todos los Santos'),
    fijo('12-06', 'Día de la Constitución'),
    fijo('12-08', 'Inmaculada'),
    fijo('12-25', 'Navidad'),
    fijo('12-26', 'Sant Esteve'),
  ];
  const oficial = year in OFICIALES;
  return lista
    .filter((x) => isoWeekday(x.fecha) !== 7)
    .map((x) => ({ ...x, oficial }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Festivos de Barcelona entre dos fechas (incluidas). */
export function festivosEntre(desde: LocalDate, hasta: LocalDate): Festivo[] {
  const out: Festivo[] = [];
  for (let y = Number(desde.slice(0, 4)); y <= Number(hasta.slice(0, 4)); y++) {
    out.push(...festivosBarcelona(y).filter((f) => f.fecha >= desde && f.fecha <= hasta));
  }
  return out;
}
