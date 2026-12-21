/**
 * Sincronización con la nube (F9.1, A3). Los datos viven primero en el
 * dispositivo; aquí se suben los cambios y se bajan los de otros dispositivos.
 *
 * Reglas:
 * - Cada registro lleva «modificado» y «borrado»: los borrados son marcas.
 * - Gana el cambio más reciente (lo mismo hace la base de datos al recibirlo).
 * - Para bajar se usa la hora del servidor, que no depende del reloj de cada
 *   dispositivo, con un margen de solape para no perder nada.
 * - Los ajustes no se sincronizan: son de cada dispositivo.
 */
import type { KakeboDB, Synced } from './db';

export const TABLAS = ['conceptos', 'gastos', 'meses', 'ingresos', 'fijos', 'objetivos', 'dias', 'notas', 'cierres', 'hucha', 'compras', 'anios', 'metas', 'imprevistos'] as const;
export type TablaSincro = (typeof TABLAS)[number];

export interface Fila {
  tabla: TablaSincro;
  id: string;
  datos: Synced & Record<string, unknown>;
  modificado: string;
  borrado: boolean;
  servidor?: string;
}

/** Lo que hace falta de la nube; en las pruebas se sustituye por una de mentira. */
export interface Remoto {
  subir(filas: Fila[]): Promise<void>;
  /** Filas con hora de servidor posterior a «desde» (o todas si es null), ordenadas por esa hora. */
  bajar(desde: string | null): Promise<Fila[]>;
  contar(): Promise<number>;
}

/** Dónde se apuntan los cursores; en el navegador, localStorage. */
export interface Memoria {
  get(k: string): string | null;
  set(k: string, v: string): void;
  del(k: string): void;
}

const K_SUBIDO = '5duros-subido';
const K_BAJADO = '5duros-bajado';
const K_VINCULADO = '5duros-vinculado';
const SOLAPE_MS = 2 * 60 * 1000;
const LOTE = 500;

export type Arranque = 'subir_todo' | 'bajar_todo' | 'preguntar' | 'listo';

export interface ResultadoSincro { subidas: number; bajadas: number }

export class Sincronizador {
  constructor(private db: KakeboDB, private remoto: Remoto, private mem: Memoria) {}

  vinculado(): boolean {
    return this.mem.get(K_VINCULADO) === 'si';
  }

  /** ¿Tiene este dispositivo datos propios, más allá de los conceptos iniciales? */
  async hayDatosPropios(): Promise<boolean> {
    for (const t of TABLAS) {
      if (t === 'conceptos') continue;
      if ((await this.db.table(t).count()) > 0) return true;
    }
    return false;
  }

  /** Qué hacer la primera vez que este dispositivo se conecta a la cuenta. */
  async arranque(): Promise<Arranque> {
    if (this.vinculado()) return 'listo';
    const enNube = await this.remoto.contar();
    if (enNube === 0) return 'subir_todo';
    return (await this.hayDatosPropios()) ? 'preguntar' : 'bajar_todo';
  }

  /** Primera conexión: este dispositivo manda y sube todo lo suyo. */
  async vincularSubiendo(): Promise<ResultadoSincro> {
    this.mem.del(K_SUBIDO);
    this.mem.del(K_BAJADO);
    this.mem.set(K_VINCULADO, 'si');
    return this.sincronizar();
  }

  /** Primera conexión: se borran los datos de este dispositivo y se usan los de la nube. */
  async vincularBajando(): Promise<ResultadoSincro> {
    await this.db.transaction('rw', TABLAS.map((t) => this.db.table(t)), async () => {
      for (const t of TABLAS) await this.db.table(t).clear();
    });
    this.mem.del(K_BAJADO);
    this.mem.set(K_SUBIDO, new Date().toISOString());
    this.mem.set(K_VINCULADO, 'si');
    const r = await this.sincronizar();
    this.mem.set(K_SUBIDO, await this.maxModificado());
    return r;
  }

  desvincular(): void {
    this.mem.del(K_VINCULADO);
    this.mem.del(K_SUBIDO);
    this.mem.del(K_BAJADO);
  }

  async sincronizar(): Promise<ResultadoSincro> {
    if (!this.vinculado()) return { subidas: 0, bajadas: 0 };
    const subidas = await this.subir();
    const bajadas = await this.bajar();
    return { subidas, bajadas };
  }

  private async maxModificado(): Promise<string> {
    let max = '';
    for (const t of TABLAS) {
      for (const r of (await this.db.table(t).toArray()) as Synced[]) if (r.modificado > max) max = r.modificado;
    }
    return max;
  }

  private async subir(): Promise<number> {
    const desde = this.mem.get(K_SUBIDO) ?? '';
    const filas: Fila[] = [];
    let max = desde;
    for (const t of TABLAS) {
      const rows = (await this.db.table(t).toArray()) as (Synced & Record<string, unknown>)[];
      for (const r of rows) {
        if (r.modificado > desde) {
          filas.push({ tabla: t, id: r.id, datos: r, modificado: r.modificado, borrado: !!r.borrado });
          if (r.modificado > max) max = r.modificado;
        }
      }
    }
    for (let i = 0; i < filas.length; i += LOTE) await this.remoto.subir(filas.slice(i, i + LOTE));
    if (max) this.mem.set(K_SUBIDO, max);
    return filas.length;
  }

  private async bajar(): Promise<number> {
    const ultimo = this.mem.get(K_BAJADO);
    const desde = ultimo ? new Date(new Date(ultimo).getTime() - SOLAPE_MS).toISOString() : null;
    const filas = await this.remoto.bajar(desde);
    let cambios = 0;
    let max = ultimo ?? '';
    await this.db.transaction('rw', TABLAS.map((t) => this.db.table(t)), async () => {
      for (const f of filas) {
        if (f.servidor && f.servidor > max) max = f.servidor;
        if (!TABLAS.includes(f.tabla)) continue;
        const local = (await this.db.table(f.tabla).get(f.id)) as Synced | undefined;
        if (!local || f.datos.modificado > local.modificado) {
          await this.db.table(f.tabla).put(f.datos);
          cambios++;
        }
      }
    });
    if (max) this.mem.set(K_BAJADO, max);
    return cambios;
  }
}
