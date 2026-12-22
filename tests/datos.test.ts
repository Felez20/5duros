import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { KakeboDB } from '../src/data/db';
import { Repo } from '../src/data/repo';
import { toExpenses, vistaSemana, vistaMes } from '../src/app/vista';

let repo: Repo;
let n = 0;
beforeEach(async () => {
  repo = new Repo(new KakeboDB(`test-${n++}`));
  await repo.init();
});

const concepto = async (nombre: string) => (await repo.conceptos()).find((c) => c.nombre === nombre)!;

describe('Datos en el dispositivo', () => {
  it('crea los conceptos iniciales una sola vez', async () => {
    const a = (await repo.conceptos()).length;
    await repo.init();
    expect((await repo.conceptos()).length).toBe(a);
    expect(a).toBeGreaterThan(10);
  });

  it('CA-R2: no guarda un gasto sin importe > 0 o sin concepto', async () => {
    const c = await concepto('Alimentación');
    await expect(repo.apuntarGasto({ fecha: '2027-01-05', importe: 0, concepto_id: c.id })).rejects.toThrow(/RN2/);
    await expect(repo.apuntarGasto({ fecha: '2027-01-05', importe: 100, concepto_id: 'no-existe' })).rejects.toThrow(/RN2/);
    const fijo = (await repo.conceptos()).find((x) => x.ambito === 'fijo')!;
    await expect(repo.apuntarGasto({ fecha: '2027-01-05', importe: 100, concepto_id: fijo.id })).rejects.toThrow(/RN2/);
  });

  it('el concepto fija la categoría del gasto (D3)', async () => {
    const g = await repo.apuntarGasto({ fecha: '2027-01-05', importe: 1250, concepto_id: (await concepto('Libros')).id });
    expect(g.categoria).toBe('cultura');
  });

  it('CA-R4: editar y borrar actualizan los totales; un borrado queda marcado (A3)', async () => {
    const c = await concepto('Bares');
    const g = await repo.apuntarGasto({ fecha: '2027-01-05', importe: 430, concepto_id: c.id });
    await repo.editarGasto(g.id, { fecha: '2027-01-06', importe: 500, concepto_id: (await concepto('Regalos')).id, descripcion: ' Café ' });
    let lista = await repo.gastos();
    expect(lista[0]).toMatchObject({ fecha: '2027-01-06', importe: 500, categoria: 'extras', descripcion: 'Café' });
    await repo.borrarGasto(g.id);
    lista = await repo.gastos();
    expect(lista).toHaveLength(0);
    const crudo = await repo.db.gastos.get(g.id);
    expect(crudo?.borrado).toBe(true);
  });

  it('CA-R5: un concepto oculto conserva su historial', async () => {
    const c = await concepto('Farmacia');
    await repo.apuntarGasto({ fecha: '2027-01-05', importe: 899, concepto_id: c.id });
    await repo.ocultarConcepto(c.id, true);
    expect((await concepto('Farmacia')).oculto).toBe(true);
    expect(await repo.gastos()).toHaveLength(1);
  });

  it('no permite dos conceptos con el mismo nombre en una categoría', async () => {
    await expect(repo.crearConcepto('alimentación', 'supervivencia')).rejects.toThrow(/RN3/);
    const nuevo = await repo.crearConcepto('Mascota', 'supervivencia');
    expect(nuevo.ambito).toBe('supervivencia');
  });

  it('un concepto puede llevar nombre en catalán, y basta con uno de los dos', async () => {
    const dos = await repo.crearConcepto(' Gimnasio ', 'extras', ' Gimnàs ');
    expect([dos.nombre, dos.nombreCa]).toEqual(['Gimnasio', 'Gimnàs']);
    const soloCa = await repo.crearConcepto('', 'extras', 'Calçotada');
    expect([soloCa.nombre, soloCa.nombreCa]).toEqual(['Calçotada', undefined]);
    await expect(repo.crearConcepto(' ', 'extras', ' ')).rejects.toThrow(/RN3/);
    await repo.renombrarConcepto(dos.id, 'Gimnasio', '');
    expect((await repo.conceptos()).find((c) => c.id === dos.id)?.nombreCa).toBeUndefined();
  });

  it('CA-R3: el monedero baja al guardar', async () => {
    const c = await concepto('Alimentación');
    const leer = async () => {
      const mapa = new Map((await repo.conceptos()).map((x) => [x.id, x]));
      return vistaSemana(toExpenses(await repo.gastos(), mapa), '2027-01-06', () => ({ base: 88000, salidas: [] })).monedero;
    };
    expect((await leer()).quedan).toBe(88000);
    await repo.apuntarGasto({ fecha: '2027-01-05', importe: 1250, concepto_id: c.id });
    expect((await leer()).quedan).toBe(86750);
    // Semana 2 arrastra lo que quedó de la 1
    const mapa = new Map((await repo.conceptos()).map((x) => [x.id, x]));
    const mes = vistaMes(toExpenses(await repo.gastos(), mapa), '2027-01-12', () => ({ base: 88000, salidas: [] }));
    expect(mes.semanas[1].wallet).toBe(86750);
  });

  it('RN5: sin presupuesto el monedero queda pendiente', async () => {
    const s = vistaSemana([], '2027-01-06', () => null);
    expect(s.monedero.quedan).toBeNull();
  });
});
