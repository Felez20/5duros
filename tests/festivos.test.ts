import { describe, expect, it } from 'vitest';
import { domingoDePascua, festivosBarcelona, festivosEntre } from '../src/core/festivos';

describe('Festivos de Barcelona', () => {
  it('Pascua de varios años', () => {
    expect(['2027', '2028', '2029', '2030', '2031'].map((y) => domingoDePascua(Number(y))))
      .toEqual(['2027-03-28', '2028-04-16', '2029-04-01', '2030-04-21', '2031-04-13']);
  });

  it('2027 coincide con el calendario oficial: 14 festivos', () => {
    const f = festivosBarcelona(2027);
    expect(f.map((x) => x.fecha)).toEqual([
      '2027-01-01', '2027-01-06', '2027-03-26', '2027-03-29', '2027-05-01', '2027-05-17', '2027-06-24',
      '2027-09-11', '2027-09-24', '2027-10-12', '2027-11-01', '2027-12-06', '2027-12-08', '2027-12-25',
    ]);
    expect(f.every((x) => x.oficial)).toBe(true);
    expect(f.filter((x) => x.local).map((x) => x.nombre)).toEqual(['Segunda Pascua', 'La Mercè']);
  });

  it('2028 se calcula y queda como previsto', () => {
    const f = festivosBarcelona(2028);
    expect(f.every((x) => !x.oficial)).toBe(true);
    expect(f.find((x) => x.nombre === 'Viernes Santo')?.fecha).toBe('2028-04-14');
    expect(f.find((x) => x.nombre === 'Segunda Pascua')?.fecha).toBe('2028-06-05');
    // en 2028, La Mercè (24 de septiembre) cae en domingo: no cuenta
    expect(f.some((x) => x.fecha === '2028-09-24')).toBe(false);
  });

  it('antes de 2027 no hay y se pueden pedir entre dos fechas de años distintos', () => {
    expect(festivosBarcelona(2026)).toEqual([]);
    expect(festivosEntre('2027-12-27', '2028-01-09').map((x) => x.fecha)).toEqual(['2028-01-01', '2028-01-06']);
  });
});
