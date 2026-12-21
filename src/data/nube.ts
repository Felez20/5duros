/**
 * Conexión con Supabase (A2): cuenta con correo y contraseña y la tabla
 * «registros». La clave publicable puede estar en el código: lo que protege
 * los datos son las reglas de acceso por fila de la base de datos.
 */
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type { Fila, Memoria, Remoto } from './sincro';

const URL_NUBE = 'https://hjcmviuzaqbymwnpdyla.supabase.co';
const CLAVE_PUBLICABLE = 'sb_publishable_f3oGtlxfr2Qkrt2_HBZVdQ_TM1r4q3o';
const PAGINA = 1000;

let cliente: SupabaseClient | null = null;
export function nube(): SupabaseClient {
  cliente ??= createClient(URL_NUBE, CLAVE_PUBLICABLE, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: '5duros-sesion' },
  });
  return cliente;
}

export const memoriaLocal: Memoria = {
  get: (k) => localStorage.getItem(k),
  set: (k, v) => localStorage.setItem(k, v),
  del: (k) => localStorage.removeItem(k),
};

export class RemotoSupabase implements Remoto {
  constructor(private sb: SupabaseClient) {}

  async subir(filas: Fila[]): Promise<void> {
    const { error } = await this.sb.from('registros').upsert(
      filas.map((f) => ({ tabla: f.tabla, id: f.id, datos: f.datos, modificado: f.modificado, borrado: f.borrado })),
      { onConflict: 'user_id,tabla,id' },
    );
    if (error) throw new Error(traducir(error.message));
  }

  async bajar(desde: string | null): Promise<Fila[]> {
    const todas: Fila[] = [];
    for (let i = 0; ; i += PAGINA) {
      let q = this.sb.from('registros').select('tabla,id,datos,modificado,borrado,servidor').order('servidor').range(i, i + PAGINA - 1);
      if (desde) q = q.gt('servidor', desde);
      const { data, error } = await q;
      if (error) throw new Error(traducir(error.message));
      todas.push(...((data ?? []) as Fila[]));
      if (!data || data.length < PAGINA) break;
    }
    return todas;
  }

  async contar(): Promise<number> {
    const { count, error } = await this.sb.from('registros').select('id', { count: 'exact', head: true });
    if (error) throw new Error(traducir(error.message));
    return count ?? 0;
  }
}

export function traducir(m: string): string {
  if (/Invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
  if (/Email not confirmed/i.test(m)) return 'Falta confirmar el correo: abre el enlace que te ha llegado.';
  if (/already registered/i.test(m)) return 'Ya existe una cuenta con ese correo: entra con tu contraseña.';
  if (/Password should be at least/i.test(m)) return 'La contraseña debe tener al menos 8 caracteres.';
  if (/row-level security|permission denied/i.test(m)) return 'Esta cuenta no tiene permiso para guardar datos en la nube.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sin conexión. Se sincronizará cuando vuelva.';
  if (/rate limit/i.test(m)) return 'Demasiados intentos. Espera unos minutos.';
  return m;
}

export type { Session };
