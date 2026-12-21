/**
 * Operaciones sobre los datos. Toda escritura valida con las reglas del núcleo
 * (RN2, RN3) y nunca borra registros: los marca (A3).
 */
import { liveQuery } from 'dexie';
import { useEffect, useState } from 'preact/hooks';
import { validateExpense, type Category } from '../core/month';
import { RuleError } from '../core/month';
import { CONCEPTOS_INICIALES } from './seed';
import {
  KAKEBO_ID,
  KakeboDB,
  newId,
  nowIso,
  type Ajustes,
  type ConceptScope,
  type Concepto,
  type Gasto,
  type GastoOrigen,
} from './db';

export const AJUSTES_INICIALES: Ajustes = {
  id: 'dispositivo',
  idioma: 'es',
  apariencia: 'auto',
  redondeo: false,
  presupuestoPrueba: null,
  modoPrueba: true,
};

export class Repo {
  constructor(public readonly db: KakeboDB) {}

  /** Crea los conceptos iniciales la primera vez. */
  async init(): Promise<void> {
    await this.db.transaction('rw', this.db.conceptos, this.db.ajustes, async () => {
      if ((await this.db.conceptos.count()) === 0) {
        const t = nowIso();
        const rows: Concepto[] = [];
        for (const [ambito, nombres] of Object.entries(CONCEPTOS_INICIALES)) {
          nombres.forEach((nombre, orden) =>
            rows.push({
              id: newId(), kakebo_id: KAKEBO_ID, creado: t, modificado: t, borrado: false,
              nombre, ambito: ambito as ConceptScope, orden, oculto: false, vigilado: false,
            }),
          );
        }
        await this.db.conceptos.bulkAdd(rows);
      }
      if (!(await this.db.ajustes.get('dispositivo'))) await this.db.ajustes.put(AJUSTES_INICIALES);
    });
  }

  // ───── Conceptos (RN3, F10.1) ─────

  async conceptos(): Promise<Concepto[]> {
    const all = await this.db.conceptos.toArray();
    return all.filter((c) => !c.borrado).sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'));
  }

  async crearConcepto(nombre: string, ambito: ConceptScope): Promise<Concepto> {
    const limpio = nombre.trim();
    if (!limpio) throw new RuleError('RN3', 'el concepto necesita un nombre');
    const existentes = (await this.conceptos()).filter((c) => c.ambito === ambito);
    if (existentes.some((c) => c.nombre.toLocaleLowerCase('es') === limpio.toLocaleLowerCase('es'))) {
      throw new RuleError('RN3', 'ya existe un concepto con ese nombre en esta categoría');
    }
    const t = nowIso();
    const c: Concepto = {
      id: newId(), kakebo_id: KAKEBO_ID, creado: t, modificado: t, borrado: false,
      nombre: limpio, ambito, orden: existentes.length, oculto: false, vigilado: false,
    };
    await this.db.conceptos.add(c);
    return c;
  }

  async renombrarConcepto(id: string, nombre: string): Promise<void> {
    const limpio = nombre.trim();
    if (!limpio) throw new RuleError('RN3', 'el concepto necesita un nombre');
    await this.db.conceptos.update(id, { nombre: limpio, modificado: nowIso() });
  }

  /** Un concepto oculto deja de ofrecerse pero conserva su historial (RN3). */
  async ocultarConcepto(id: string, oculto: boolean): Promise<void> {
    await this.db.conceptos.update(id, { oculto, modificado: nowIso() });
  }

  async moverConcepto(id: string, delta: -1 | 1): Promise<void> {
    const c = await this.db.conceptos.get(id);
    if (!c) return;
    const hermanos = (await this.conceptos()).filter((x) => x.ambito === c.ambito);
    const i = hermanos.findIndex((x) => x.id === id);
    const j = i + delta;
    if (j < 0 || j >= hermanos.length) return;
    [hermanos[i], hermanos[j]] = [hermanos[j], hermanos[i]];
    const t = nowIso();
    await this.db.transaction('rw', this.db.conceptos, async () => {
      for (let k = 0; k < hermanos.length; k++) {
        if (hermanos[k].orden !== k) await this.db.conceptos.update(hermanos[k].id, { orden: k, modificado: t });
      }
    });
  }

  // ───── Gastos (RN2, F3.1, F3.3) ─────

  async gastos(): Promise<Gasto[]> {
    return (await this.db.gastos.toArray()).filter((g) => !g.borrado);
  }

  async apuntarGasto(input: {
    fecha: string; importe: number; concepto_id: string; descripcion?: string; origen?: GastoOrigen;
  }): Promise<Gasto> {
    const concepto = await this.db.conceptos.get(input.concepto_id);
    if (!concepto || concepto.borrado || concepto.ambito === 'fijo') throw new RuleError('RN2', 'falta el concepto');
    const categoria = concepto.ambito as Category;
    validateExpense({ date: input.fecha, amount: input.importe, category: categoria, concept: concepto.nombre });
    const t = nowIso();
    const g: Gasto = {
      id: newId(), kakebo_id: KAKEBO_ID, creado: t, modificado: t, borrado: false,
      fecha: input.fecha, importe: input.importe, categoria, concepto_id: concepto.id,
      descripcion: (input.descripcion ?? '').trim(), origen: input.origen ?? 'manual',
    };
    await this.db.gastos.add(g);
    return g;
  }

  async editarGasto(id: string, cambios: { fecha: string; importe: number; concepto_id: string; descripcion: string }): Promise<void> {
    const concepto = await this.db.conceptos.get(cambios.concepto_id);
    if (!concepto || concepto.ambito === 'fijo') throw new RuleError('RN2', 'falta el concepto');
    const categoria = concepto.ambito as Category;
    validateExpense({ date: cambios.fecha, amount: cambios.importe, category: categoria, concept: concepto.nombre });
    await this.db.gastos.update(id, { ...cambios, descripcion: cambios.descripcion.trim(), categoria, modificado: nowIso() });
  }

  /** Borrar = marcar, para que no reaparezca al sincronizar (A3). */
  async borrarGasto(id: string): Promise<void> {
    await this.db.gastos.update(id, { borrado: true, modificado: nowIso() });
  }

  // ───── Ajustes ─────

  async ajustes(): Promise<Ajustes> {
    return (await this.db.ajustes.get('dispositivo')) ?? AJUSTES_INICIALES;
  }

  async cambiarAjustes(cambios: Partial<Omit<Ajustes, 'id'>>): Promise<void> {
    const actual = await this.ajustes();
    await this.db.ajustes.put({ ...actual, ...cambios });
  }

  /** Solo para pruebas de la iteración 2: deja la app como recién instalada. */
  async borrarTodo(): Promise<void> {
    await this.db.transaction('rw', this.db.conceptos, this.db.gastos, this.db.ajustes, async () => {
      await this.db.gastos.clear();
      await this.db.conceptos.clear();
      await this.db.ajustes.clear();
    });
    await this.init();
  }
}

/** Hook: se vuelve a calcular solo cuando cambian los datos que lee. */
export function useLive<T>(query: () => Promise<T>, deps: unknown[] = []): T | undefined {
  const [value, setValue] = useState<T | undefined>(undefined);
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: setValue, error: (e) => console.error(e) });
    return () => sub.unsubscribe();
  }, deps);
  return value;
}
