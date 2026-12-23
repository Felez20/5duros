import { describe, expect, it } from 'vitest';
import { nombreCatalan, ponerNombresPropios, traducirTexto } from '../src/app/idioma';

describe('Catalán', () => {
  it('traduce textos fijos, con cifras y con meses', () => {
    expect(traducirTexto('Ajustes')).toBe('Ajustos');
    expect(traducirTexto('  Guardar  ')).toBe('  Desar  ');
    expect(traducirTexto('Preparar diciembre')).toBe('Preparar desembre');
    expect(traducirTexto('Semana 3 · 21-27 dic')).toBe('Setmana 3 · 21-27 des');
    expect(traducirTexto('Hoy, lunes 21')).toBe('Avui, dilluns 21');
    expect(traducirTexto('Guardar en Alimentación')).toBe('Desar a Alimentació');
    expect(traducirTexto('RN14: ese mes está cerrado; corrige con un apunte en el mes en curso')).toBe('aquest mes està tancat; corregeix-ho amb un apunt al mes en curs');
    expect(traducirTexto('4 de abril')).toBe("4 d'abril");
    expect(traducirTexto('X 23')).toBe('Dc 23');
    expect(traducirTexto('Queda para acabar enero')).toBe('Queda per acabar gener');
    expect(traducirTexto('Disponible al empezar la semana 2')).toBe('Disponible en començar la setmana 2');
    expect(traducirTexto('Semana 3: empezaste con')).toBe('Setmana 3: vas començar amb');
    expect(traducirTexto('④ de abril')).toBe("④ d'abril");
  });
  it('no toca importes ni lo que no conoce', () => {
    expect(traducirTexto('1.250,00 €')).toBe('1.250,00 €');
    expect(traducirTexto('Cocinar en casa')).toBe('Cocinar en casa');
  });

  it('usa el nombre en catalán que el usuario pone a sus conceptos', () => {
    ponerNombresPropios([{ nombre: 'Gimnasio', nombreCa: 'Gimnàs' }, { nombre: 'Luz', nombreCa: 'Electricitat' }, { nombre: 'Mascota' }]);
    expect(traducirTexto('Gimnasio')).toBe('Gimnàs');
    expect(traducirTexto('Luz')).toBe('Electricitat');
    expect(traducirTexto('Guardar en Gimnasio')).toBe('Desar a Gimnàs');
    expect(traducirTexto('Mascota')).toBe('Mascota');
    expect(nombreCatalan({ nombre: 'Agua' })).toBe('Aigua');
    expect(nombreCatalan({ nombre: 'Mascota' })).toBe('Mascota');
    ponerNombresPropios([]);
    expect(traducirTexto('Luz')).toBe('Llum');
  });
});
