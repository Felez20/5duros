import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  elegirTrasEntrar, inicialAutor, kakeboActual, kakeboLegado, memoriaDe, nombreBD, ponerActual, type KakeboInfo,
} from '../src/data/kakebos';
import { KakeboDB } from '../src/data/db';
import { ponerAutor, Repo } from '../src/data/repo';
import { Sincronizador, type Fila, type Memoria, type Remoto } from '../src/data/sincro';

// localStorage de mentira (las pruebas corren fuera del navegador)
const ls = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => void ls.set(k, v),
  removeItem: (k: string) => void ls.delete(k), clear: () => ls.clear(),
};
const base: Memoria = { get: (k) => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v), del: (k) => localStorage.removeItem(k) };

const M = 'u-miquel', E = 'u-ella';
const kk = (id: string, personal: boolean, compartido = false): KakeboInfo => ({
  id, nombre: compartido ? 'Casa' : 'Personal', color: null, compartido, personal,
  miembros: compartido ? [{ user_id: M, nombre: 'Miquel' }, { user_id: E, nombre: 'Ella' }] : [{ user_id: M, nombre: 'Miquel' }],
});
const deMiquel = [kk('pm', true), kk('casa', false, true)];
const deElla = [kk('pe', true), kk('casa', false, true)];

beforeEach(() => ls.clear());

describe('Qué Kakebo se abre', () => {
  it('al actualizar, los datos de siempre pasan a ser el Kakebo personal sin mover nada', () => {
    base.set('5duros-vinculado', 'si');
    expect(elegirTrasEntrar(deMiquel)).toBeNull(); // no hace falta recargar
    expect(kakeboActual()).toBe('pm');
    expect(kakeboLegado()).toBe('pm');
    expect(nombreBD('pm')).toBe('5duros');
    expect(memoriaDe('pm', base).get('5duros-vinculado')).toBe('si');
  });

  it('cada Kakebo compartido tiene su base de datos y sus marcas aparte', () => {
    elegirTrasEntrar(deMiquel);
    expect(nombreBD('casa')).toBe('5duros-k-casa');
    memoriaDe('casa', base).set('5duros-vinculado', 'si');
    expect(base.get('5duros-vinculado')).toBeNull();
    expect(memoriaDe('casa', base).get('5duros-vinculado')).toBe('si');
  });

  it('si entra otra cuenta en el dispositivo, abre su personal y no el de la anterior', () => {
    elegirTrasEntrar(deMiquel);
    expect(elegirTrasEntrar(deElla)).toBe('pe');
    expect(kakeboActual()).toBe('pe');
    expect(nombreBD('pe')).toBe('5duros-k-pe'); // la base de datos de Miquel no se toca
  });

  it('Casa sigue abierta si la otra cuenta también es miembro', () => {
    elegirTrasEntrar(deMiquel);
    ponerActual('casa');
    expect(elegirTrasEntrar(deElla)).toBeNull();
    expect(kakeboActual()).toBe('casa');
  });

  it('la inicial de quién apuntó solo se ve en Kakebos compartidos', () => {
    elegirTrasEntrar(deMiquel);
    expect(inicialAutor(E)).toBeNull();
    ponerActual('casa');
    expect(inicialAutor(E)).toBe('E');
    expect(inicialAutor(undefined)).toBeNull();
  });
});

/** Nube de mentira con registros por Kakebo, como la base de datos real. */
class NubeKakebos {
  filas = new Map<string, Fila & { kakebo: string }>();
  reloj = 0;
  remoto(kakebo: string): Remoto {
    return {
      subir: async (fs) => {
        for (const f of fs) {
          const k = `${kakebo}/${f.tabla}/${f.id}`;
          const antes = this.filas.get(k);
          if (antes && f.modificado < antes.modificado) continue;
          this.filas.set(k, { ...structuredClone(f), kakebo, servidor: new Date(Date.UTC(2027, 0, 1) + ++this.reloj * 1000).toISOString() });
        }
      },
      bajar: async (desde) => [...this.filas.values()].filter((f) => f.kakebo === kakebo && (!desde || f.servidor! > desde))
        .sort((a, b) => a.servidor!.localeCompare(b.servidor!)).map((f) => structuredClone(f)),
      contar: async () => [...this.filas.values()].filter((f) => f.kakebo === kakebo).length,
    };
  }
}

describe('Sincronizar varios Kakebos', () => {
  let n = 0;
  const abrir = async (nube: NubeKakebos, kakebo: string, autor: string) => {
    ponerAutor(autor);
    const repo = new Repo(new KakeboDB(`kk-${n++}`));
    await repo.init();
    return { repo, s: new Sincronizador(repo.db, nube.remoto(kakebo), memoriaDe(kakebo, base)) };
  };
  const alimentacion = async (r: Repo) => (await r.conceptos()).find((c) => c.nombre === 'Alimentación')!.id;

  it('lo que Miquel apunta en Casa lo ve ella, con su autor; lo personal no se mezcla', async () => {
    const nube = new NubeKakebos();
    elegirTrasEntrar(deMiquel);
    const personal = await abrir(nube, 'pm', M);
    await personal.repo.apuntarGasto({ fecha: '2027-01-05', importe: 900, concepto_id: await alimentacion(personal.repo) });
    await personal.s.vincularSubiendo();

    const casaM = await abrir(nube, 'casa', M);
    expect(await casaM.s.arranque()).toBe('subir_todo');
    await casaM.repo.apuntarGasto({ fecha: '2027-01-06', importe: 4500, concepto_id: await alimentacion(casaM.repo) });
    await casaM.s.vincularSubiendo();

    ls.clear(); // otro dispositivo: el de ella
    elegirTrasEntrar(deElla);
    const casaE = await abrir(nube, 'casa', E);
    expect(await casaE.s.arranque()).toBe('bajar_todo');
    await casaE.s.vincularBajando();
    const gastos = await casaE.repo.gastos();
    expect(gastos.map((g) => [g.importe, g.autor])).toEqual([[4500, M]]);

    // Ella corrige el gasto; a Miquel le llega y sigue constando que lo apuntó él
    await casaE.repo.editarGasto(gastos[0].id, { fecha: gastos[0].fecha, importe: 4700, concepto_id: gastos[0].concepto_id, descripcion: '' });
    await casaE.s.sincronizar();
    await casaM.s.sincronizar();
    expect((await casaM.repo.gastos()).map((g) => [g.importe, g.autor])).toEqual([[4700, M]]);
    expect((await personal.repo.gastos()).map((g) => g.importe)).toEqual([900]);
  });
});
