import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { KakeboDB } from '../src/data/db';
import { Repo } from '../src/data/repo';
import { Sincronizador, type Fila, type Memoria, type Remoto } from '../src/data/sincro';

/** Nube de mentira con la misma regla que la base de datos: gana el más reciente. */
class NubeFalsa implements Remoto {
  filas = new Map<string, Fila>();
  reloj = 0;
  async subir(fs: Fila[]) {
    for (const f of fs) {
      const k = `${f.tabla}/${f.id}`;
      const antes = this.filas.get(k);
      if (antes && f.modificado < antes.modificado) continue;
      this.filas.set(k, { ...structuredClone(f), servidor: new Date(Date.UTC(2027, 0, 1) + ++this.reloj * 1000).toISOString() });
    }
  }
  async bajar(desde: string | null) {
    return [...this.filas.values()].filter((f) => !desde || f.servidor! > desde).sort((a, b) => a.servidor!.localeCompare(b.servidor!)).map((f) => structuredClone(f));
  }
  async contar() { return this.filas.size; }
}

const memoria = (): Memoria => {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), del: (k) => void m.delete(k) };
};
const espera = () => new Promise((r) => setTimeout(r, 5));

let n = 0;
let nubeF: NubeFalsa;
async function dispositivo() {
  const repo = new Repo(new KakeboDB(`sincro-${n++}`));
  await repo.init();
  const s = new Sincronizador(repo.db, nubeF, memoria());
  return { repo, s };
}
const concepto = async (repo: Repo, nombre: string) => (await repo.conceptos()).find((c) => c.nombre === nombre)!;

beforeEach(() => { nubeF = new NubeFalsa(); });

describe('Sincronización entre dispositivos', () => {
  it('el primer dispositivo sube todo; el segundo, sin datos propios, baja todo y no duplica conceptos', async () => {
    const a = await dispositivo();
    await a.repo.apuntarGasto({ fecha: '2027-01-05', importe: 1250, concepto_id: (await concepto(a.repo, 'Alimentación')).id });
    expect(await a.s.arranque()).toBe('subir_todo');
    await a.s.vincularSubiendo();

    const b = await dispositivo();
    expect(await b.s.arranque()).toBe('bajar_todo');
    await b.s.vincularBajando();
    expect((await b.repo.gastos()).map((g) => g.importe)).toEqual([1250]);
    expect((await b.repo.conceptos()).length).toBe((await a.repo.conceptos()).length);
  });

  it('pregunta si el segundo dispositivo ya tiene datos propios', async () => {
    const a = await dispositivo();
    await a.s.vincularSubiendo();
    const b = await dispositivo();
    await b.repo.apuntarGasto({ fecha: '2027-01-05', importe: 100, concepto_id: (await concepto(b.repo, 'Bares')).id });
    expect(await b.s.arranque()).toBe('preguntar');
  });

  it('un gasto apuntado en un dispositivo aparece en el otro, y su borrado también', async () => {
    const a = await dispositivo();
    await a.s.vincularSubiendo();
    const b = await dispositivo();
    await b.s.vincularBajando();

    const g = await a.repo.apuntarGasto({ fecha: '2027-01-06', importe: 430, concepto_id: (await concepto(a.repo, 'Bares')).id });
    await a.s.sincronizar();
    await b.s.sincronizar();
    expect((await b.repo.gastos()).map((x) => x.importe)).toEqual([430]);

    await espera();
    await b.repo.borrarGasto(g.id);
    await b.s.sincronizar();
    await a.s.sincronizar();
    expect(await a.repo.gastos()).toEqual([]);
  });

  it('si dos dispositivos cambian lo mismo, gana el cambio más reciente', async () => {
    const a = await dispositivo();
    await a.s.vincularSubiendo();
    const b = await dispositivo();
    await b.s.vincularBajando();
    const c = await concepto(a.repo, 'Bares');
    const g = await a.repo.apuntarGasto({ fecha: '2027-01-06', importe: 500, concepto_id: c.id });
    await a.s.sincronizar(); await b.s.sincronizar();

    await espera();
    await a.repo.editarGasto(g.id, { fecha: '2027-01-06', importe: 600, concepto_id: c.id, descripcion: '' });
    await espera();
    await b.repo.editarGasto(g.id, { fecha: '2027-01-06', importe: 700, concepto_id: c.id, descripcion: '' });
    // Sube primero el más reciente (b) y luego el antiguo (a): la nube no retrocede.
    await b.s.sincronizar(); await a.s.sincronizar(); await b.s.sincronizar();
    expect((await a.repo.gastos())[0].importe).toBe(700);
    expect((await b.repo.gastos())[0].importe).toBe(700);
  });

  it('los conceptos de sistema creados sin conexión en dos dispositivos se unen en uno', async () => {
    const a = await dispositivo();
    await a.s.vincularSubiendo();
    const b = await dispositivo();
    await b.s.vincularBajando();
    const ia = await a.repo.conceptoSistema('Cargo de tarjeta', 'extras');
    const ib = await b.repo.conceptoSistema('Cargo de tarjeta', 'extras');
    expect(ia).toBe(ib);
    await a.s.sincronizar(); await b.s.sincronizar(); await a.s.sincronizar();
    expect((await a.repo.db.conceptos.toArray()).filter((x) => x.nombre === 'Cargo de tarjeta').length).toBe(1);
  });

  it('sin vincular no sube nada', async () => {
    const a = await dispositivo();
    expect(await a.s.sincronizar()).toEqual({ subidas: 0, bajadas: 0 });
    expect(nubeF.filas.size).toBe(0);
  });
});

describe('Copia completa', () => {
  it('exporta e importa todos los datos sin perder ni un céntimo', async () => {
    const a = await dispositivo();
    await a.repo.apuntarGasto({ fecha: '2027-01-05', importe: 1999, concepto_id: (await concepto(a.repo, 'Libros')).id });
    const copia = JSON.parse(JSON.stringify(await a.repo.exportar()));
    const b = await dispositivo();
    await b.repo.importar(copia);
    expect((await b.repo.gastos()).map((g) => g.importe)).toEqual([1999]);
    expect((await b.repo.conceptos()).length).toBe((await a.repo.conceptos()).length);
  });

  it('rechaza un fichero que no es una copia', async () => {
    const a = await dispositivo();
    await expect(a.repo.importar({ hola: 1 })).rejects.toThrow('no es una copia');
  });
});

describe('Copia nocturna cifrada', () => {
  it('la app abre una copia cifrada igual que la genera la tarea nocturna', async () => {
    const { descifrar, esCifrada } = await import('../src/data/cifrado');
    const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer)));
    const pass = 'una frase larga';
    const sal = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    const llave = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 1000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const copia = { app: '5duros', version: 1, fecha: 'x', tablas: { gastos: [] } };
    const datos = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, llave, new TextEncoder().encode(JSON.stringify(copia)));
    const fichero = { app: '5duros', cifrado: 'AES-GCM', kdf: 'PBKDF2-SHA256', iter: 1000, sal: b64(sal), iv: b64(iv), datos: b64(datos) };
    expect(esCifrada(fichero)).toBe(true);
    expect(await descifrar(fichero as never, pass)).toEqual(copia);
    await expect(descifrar(fichero as never, 'otra')).rejects.toThrow('incorrecta');
  });
});
