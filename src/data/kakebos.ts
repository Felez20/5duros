/**
 * Varios Kakebos por cuenta (14_CUENTAS_Y_KAKEBO_COMPARTIDO): el personal de
 * cada persona y los compartidos, como Casa. Cada Kakebo es un libro completo e
 * independiente: en el dispositivo vive en su propia base de datos local y se
 * sincroniza por separado. Aquí se recuerda cuáles hay y cuál está abierto.
 *
 * La base de datos local de siempre («5duros») y sus marcas de sincronización
 * pasan a ser las del Kakebo personal de la primera cuenta que entra con esta
 * versión, para que nada se mueva ni se copie al actualizar.
 */
import type { Memoria } from './sincro';

export interface Miembro { user_id: string; nombre: string }
export interface KakeboInfo {
  id: string;
  nombre: string;
  color: string | null;
  compartido: boolean;
  personal: boolean;
  miembros: Miembro[];
}

const K_LISTA = '5duros-kakebos';
const K_ACTUAL = '5duros-actual';
const K_LEGADO = '5duros-legado';
export const BD_LEGADO = '5duros';

const leer = <T,>(k: string): T | null => {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : null; } catch { return null; }
};

export function listaKakebos(): KakeboInfo[] { return leer<KakeboInfo[]>(K_LISTA) ?? []; }
export function guardarLista(l: KakeboInfo[]): void { localStorage.setItem(K_LISTA, JSON.stringify(l)); }
export function kakeboActual(): string | null { return localStorage.getItem(K_ACTUAL); }
export function ponerActual(id: string): void { localStorage.setItem(K_ACTUAL, id); }
export function kakeboLegado(): string | null { return localStorage.getItem(K_LEGADO); }
export function ponerLegado(id: string): void { localStorage.setItem(K_LEGADO, id); }

export const infoActual = (): KakeboInfo | null => listaKakebos().find((k) => k.id === kakeboActual()) ?? null;

/** Usa la base de datos de siempre: sin Kakebo elegido aún, o el que la heredó. */
const esLegado = (id: string | null) => !id || id === kakeboLegado();

export function nombreBD(id: string | null): string {
  return esLegado(id) ? BD_LEGADO : `5duros-k-${id}`;
}

/** Marcas de sincronización de un Kakebo (las de siempre para el legado). */
export function memoriaDe(id: string | null, base: Memoria): Memoria {
  if (esLegado(id)) return base;
  const k = (x: string) => `${x}@${id}`;
  return { get: (x) => base.get(k(x)), set: (x, v) => base.set(k(x), v), del: (x) => base.del(k(x)) };
}

/** Nombre que se ve: el personal es «Mi Kakebo». */
export const nombreVisible = (k: KakeboInfo) => (k.personal ? 'Mi Kakebo' : k.nombre);
export const colorDe = (k: KakeboInfo) => k.color ?? 'var(--acento)';

/**
 * Decide qué Kakebo abrir al conocer la lista de la cuenta. Devuelve el id si
 * hay que cambiar de Kakebo (y recargar), o null si el abierto sirve.
 */
export function elegirTrasEntrar(lista: KakeboInfo[]): string | null {
  guardarLista(lista);
  const personal = lista.find((k) => k.personal) ?? lista[0];
  if (!personal) return null;
  const actual = kakeboActual();
  if (!actual) {
    // Primera vez con Kakebos en este dispositivo: lo que había pasa a ser el personal.
    if (!kakeboLegado()) ponerLegado(personal.id);
    ponerActual(personal.id);
    return nombreBD(personal.id) === BD_LEGADO ? null : personal.id;
  }
  if (lista.some((k) => k.id === actual)) return null;
  ponerActual(personal.id); // otra cuenta en este dispositivo
  return personal.id;
}

/** Inicial de quien apuntó algo, solo en Kakebos compartidos. */
export function inicialAutor(autor: string | undefined): string | null {
  const k = infoActual();
  if (!autor || !k?.compartido) return null;
  const m = k.miembros.find((x) => x.user_id === autor);
  return m?.nombre ? m.nombre.trim().charAt(0).toUpperCase() : null;
}

export function nombreAutor(autor: string | undefined): string | null {
  const k = infoActual();
  if (!autor || !k?.compartido) return null;
  return k.miembros.find((x) => x.user_id === autor)?.nombre || null;
}
