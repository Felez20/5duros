/** Modo tinta (Mudita Kompakt): teclado de importe, páginas, listas y código de bloqueo. */
import { describe, expect, it } from 'vitest';
import { crearBloqueo, codigoValido, type Almacen } from '../src/tinta/codigo';
import { conceptosDe, gastosDelDia, MAX_IMPORTE, paginar, porcentajeGastado, pulsarTecla } from '../src/tinta/logica';
import type { Concepto, Gasto } from '../src/data/db';

const base = { kakebo_id: 'k', modificado: '2027-01-07T10:00:00Z', borrado: false };

describe('teclado de importe', () => {
  it('escribe céntimos de derecha a izquierda: 2, 3, 4, 5 = 23,45 €', () => {
    let c = 0;
    for (const k of ['2', '3', '4', '5']) c = pulsarTecla(c, k);
    expect(c).toBe(2345);
  });
  it('«00» multiplica por cien y borrar quita la última cifra', () => {
    expect(pulsarTecla(12, '00')).toBe(1200);
    expect(pulsarTecla(2345, '⌫')).toBe(234);
    expect(pulsarTecla(0, '⌫')).toBe(0);
  });
  it('nunca pasa del máximo', () => {
    expect(pulsarTecla(MAX_IMPORTE, '9')).toBe(MAX_IMPORTE);
    expect(pulsarTecla(1_000_000, '00')).toBe(1_000_000);
  });
});

describe('páginas', () => {
  const xs = [1, 2, 3, 4, 5, 6, 7];
  it('reparte en páginas y vuelve a la primera después de la última', () => {
    expect(paginar(xs, 5, 0)).toEqual({ items: [1, 2, 3, 4, 5], pagina: 0, paginas: 2 });
    expect(paginar(xs, 5, 1)).toEqual({ items: [6, 7], pagina: 1, paginas: 2 });
    expect(paginar(xs, 5, 2).pagina).toBe(0);
  });
  it('una lista vacía tiene una página', () => {
    expect(paginar([], 5, 0)).toEqual({ items: [], pagina: 0, paginas: 1 });
  });
});

describe('listas', () => {
  const c = (id: string, ambito: Concepto['ambito'], oculto = false): Concepto =>
    ({ ...base, id, creado: '', nombre: id, ambito, orden: 0, oculto, vigilado: false });
  it('conceptos de una categoría sin los ocultos, salvo el elegido', () => {
    const lista = [c('a', 'ocio'), c('b', 'ocio', true), c('f', 'fijo'), c('s', 'supervivencia')];
    expect(conceptosDe(lista, 'ocio').map((x) => x.id)).toEqual(['a']);
    expect(conceptosDe(lista, 'ocio', 'b').map((x) => x.id)).toEqual(['a', 'b']);
  });
  it('gastos de un día en el orden en que se apuntaron, sin los borrados', () => {
    const g = (id: string, fecha: string, creado: string, borrado = false): Gasto =>
      ({ ...base, borrado, id, creado, fecha, importe: 100, categoria: 'ocio', concepto_id: 'a', descripcion: '', origen: 'manual' });
    const gs = [g('2', '2027-01-07', '2027-01-07T12:00'), g('1', '2027-01-07', '2027-01-07T09:00'), g('x', '2027-01-07', '2027-01-07T10:00', true), g('o', '2027-01-06', '2027-01-06T09:00')];
    expect(gastosDelDia(gs, '2027-01-07').map((x) => x.id)).toEqual(['1', '2']);
  });
  it('barra del monedero entre 0 y 100', () => {
    expect(porcentajeGastado(15000, 3915)).toBe(26);
    expect(porcentajeGastado(15000, 20000)).toBe(100);
    expect(porcentajeGastado(null, 0)).toBe(0);
    expect(porcentajeGastado(0, 500)).toBe(100);
  });
});

describe('código de bloqueo', () => {
  const almacen = (): Almacen => {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
  };
  it('solo acepta de 4 a 8 cifras', () => {
    expect(codigoValido('1234')).toBe(true);
    expect(codigoValido('12345678')).toBe(true);
    expect(codigoValido('123')).toBe(false);
    expect(codigoValido('12a4')).toBe(false);
  });
  it('abre con el código correcto, no con otro, y no guarda el código', async () => {
    const a = almacen();
    const b = crearBloqueo(a);
    expect(b.activo()).toBe(false);
    await b.poner('2468');
    expect(b.activo()).toBe(true);
    expect(await b.comprobar('2468')).toBe(true);
    expect(await b.comprobar('1357')).toBe(false);
    expect(a.getItem('5duros-tinta-codigo')).not.toContain('2468');
    b.quitar();
    expect(b.activo()).toBe(false);
  });
});
