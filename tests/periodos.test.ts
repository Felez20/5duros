import { describe, expect, it } from 'vitest';
import {
  firstUsableMonth,
  formatDate,
  kakeboMonth,
  kakeboYear,
  monthOfDate,
  todayInMadrid,
  weekOfDate,
} from '../src/core/calendar';

describe('Periodos (CA-P)', () => {
  it('CA-P1: enero de 2027 del 4/1 al 31/1 y febrero del 1/2 al 28/2, 4 semanas cada uno', () => {
    const ene = kakeboMonth(2027, 1);
    expect([ene.start, ene.end, ene.weeks.length]).toEqual(['2027-01-04', '2027-01-31', 4]);
    const feb = kakeboMonth(2027, 2);
    expect([feb.start, feb.end, feb.weeks.length]).toEqual(['2027-02-01', '2027-02-28', 4]);
  });

  it('CA-P2: marzo de 2027 del 1/3 al 4/4, 5 semanas', () => {
    const mar = kakeboMonth(2027, 3);
    expect([mar.start, mar.end, mar.weeks.length]).toEqual(['2027-03-01', '2027-04-04', 5]);
    expect(mar.weeks[4]).toEqual({ index: 5, start: '2027-03-29', end: '2027-04-04' });
  });

  it('CA-P3: el año 2027 va del 4/1/2027 al 2/1/2028', () => {
    const y = kakeboYear(2027);
    expect([y.start, y.end]).toEqual(['2027-01-04', '2028-01-02']);
    expect(y.weeks).toBe(52);
  });

  it('CA-P4: enero de 2026 empieza el lunes 5/1/2026', () => {
    expect(kakeboMonth(2026, 1).start).toBe('2026-01-05');
  });

  it('CA-P5: el viernes 1/1/2027 es de la última semana de diciembre de 2026', () => {
    expect(monthOfDate('2027-01-01')).toEqual({ year: 2026, month: 12 });
    const { month, week } = weekOfDate('2027-01-01');
    expect(month.end).toBe('2027-01-03');
    expect(week.index).toBe(month.weeks.length);
    expect(week).toEqual({ index: 4, start: '2026-12-28', end: '2027-01-03' });
  });

  it('CA-P6: el día cambia a medianoche de Madrid, también con el cambio de hora', () => {
    // Domingo 28/3/2027: cambio a horario de verano (UTC+1 → UTC+2)
    expect(todayInMadrid(new Date('2027-03-28T21:59:59Z'))).toBe('2027-03-28');
    expect(todayInMadrid(new Date('2027-03-28T22:00:00Z'))).toBe('2027-03-29');
    // Domingo 31/10/2027: cambio a horario de invierno (UTC+2 → UTC+1)
    expect(todayInMadrid(new Date('2027-10-31T22:59:59Z'))).toBe('2027-10-31');
    expect(todayInMadrid(new Date('2027-10-31T23:00:00Z'))).toBe('2027-11-01');
    // El domingo 28/3 es la última día de la semana 4; el lunes 29/3 empieza la 5
    expect(weekOfDate('2027-03-28').week.index).toBe(4);
    expect(weekOfDate('2027-03-29').week.index).toBe(5);
  });

  it('RP1: todos los días de 2020 a 2035 pertenecen a una sola semana y meses sin huecos', () => {
    let prevEnd: string | null = null;
    for (let y = 2020; y <= 2035; y++) {
      for (let m = 1; m <= 12; m++) {
        const k = kakeboMonth(y, m);
        expect([4, 5]).toContain(k.weeks.length);
        if (prevEnd) {
          const d = new Date(prevEnd + 'T00:00:00Z');
          d.setUTCDate(d.getUTCDate() + 1);
          expect(k.start).toBe(d.toISOString().slice(0, 10));
        }
        prevEnd = k.end;
      }
      expect([52, 53]).toContain(kakeboYear(y).weeks);
    }
  });

  it('RN16: la primera vez se empieza el próximo primer lunes de mes', () => {
    expect(firstUsableMonth('2026-12-21').start).toBe('2027-01-04');
    expect(firstUsableMonth('2027-01-04').start).toBe('2027-01-04');
    expect(firstUsableMonth('2027-01-02').start).toBe('2027-01-04');
    expect(firstUsableMonth('2027-01-05').start).toBe('2027-02-01');
  });

  it('CA-A6: fechas como 4/1/2027', () => {
    expect(formatDate('2027-01-04')).toBe('4/1/2027');
  });
});
