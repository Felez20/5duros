import { describe, expect, it } from 'vitest';
import { estimadoSemana } from '../src/app/vista';

describe('Estimado para gastar en la semana', () => {
  it('reparte lo que queda entre las semanas que faltan, contando la actual', () => {
    expect(estimadoSemana(152449, 1, 4)).toBe(38112); // 1.524,49 ÷ 4 = 381,12
    expect(estimadoSemana(112449, 2, 4)).toBe(37483); // 1.124,49 ÷ 3 = 374,83
    expect(estimadoSemana(50000, 3, 5)).toBe(16666);
  });
  it('en la última semana es todo lo que queda', () => {
    expect(estimadoSemana(12345, 4, 4)).toBe(12345);
  });
  it('si no queda dinero, el estimado es negativo o cero, sin redondear hacia abajo', () => {
    expect(estimadoSemana(-1001, 3, 4)).toBe(-500);
    expect(estimadoSemana(0, 1, 4)).toBe(0);
  });
});
