/**
 * Servicio de cuenta y sincronización para la interfaz: sesión, estado y
 * sincronizar al abrir, al volver la conexión, tras cada cambio y cada minuto.
 */
import Dexie from 'dexie';
import { useEffect, useState } from 'preact/hooks';
import type { KakeboDB } from '../data/db';
import { elegirTrasEntrar, kakeboActual, listaKakebos, memoriaDe, ponerActual, type KakeboInfo } from '../data/kakebos';
import { memoriaLocal, misKakebos, nube, RemotoSupabase, traducir, type Session } from '../data/nube';
import { ponerAutor } from '../data/repo';
import { Sincronizador, type Arranque, type Memoria } from '../data/sincro';

export interface EstadoNube {
  sesion: Session | null;
  correo: string | null;
  vinculado: boolean;
  sincronizando: boolean;
  ultima: string | null; // ISO de la última sincronización correcta
  error: string | null;
  arranque: Arranque | null; // pendiente de decidir en la primera conexión
  recuperando: boolean; // llegó desde el enlace de «he olvidado la contraseña»
  kakebos: KakeboInfo[]; // los de la cuenta (la última lista conocida)
  kakebo: string | null; // el abierto
}

type Oyente = (e: EstadoNube) => void;

export class ServicioNube {
  private s: Sincronizador;
  private oyentes = new Set<Oyente>();
  private espera: ReturnType<typeof setTimeout> | null = null;
  private ocupado = false;
  private otraVez = false;
  private mem: Memoria;
  private listaAlDia = false;
  estado: EstadoNube;

  constructor(db: KakeboDB, private kakebo: string | null = kakeboActual()) {
    this.mem = memoriaDe(kakebo, memoriaLocal);
    this.estado = {
      sesion: null, correo: null, vinculado: false, sincronizando: false, ultima: this.mem.get('5duros-ultima'),
      error: null, arranque: null, recuperando: false, kakebos: listaKakebos(), kakebo,
    };
    this.s = new Sincronizador(db, new RemotoSupabase(nube(), () => this.kakebo!), this.mem);
    this.cambiar({ vinculado: this.s.vinculado() });
    nube().auth.getSession().then(({ data }) => this.alCambiarSesion(data.session));
    nube().auth.onAuthStateChange((ev, sesion) => {
      if (ev === 'PASSWORD_RECOVERY') this.cambiar({ recuperando: true });
      this.alCambiarSesion(sesion);
    });
    Dexie.on('storagemutated', () => { if (!this.ocupado) this.programar(2000); });
    window.addEventListener('online', () => this.programar(500));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.programar(500); });
    setInterval(() => { if (document.visibilityState === 'visible') this.programar(0); }, 60_000);
  }

  escuchar(f: Oyente): () => void {
    this.oyentes.add(f);
    return () => this.oyentes.delete(f);
  }

  private cambiar(p: Partial<EstadoNube>) {
    this.estado = { ...this.estado, ...p };
    this.oyentes.forEach((f) => f(this.estado));
  }

  /**
   * Pide a la nube los Kakebos de la cuenta y abre el que toca. Devuelve false
   * si hay que recargar la app para abrir otro Kakebo.
   */
  private async ponerKakebos(): Promise<boolean> {
    const lista = await misKakebos(nube());
    const otro = elegirTrasEntrar(lista);
    this.listaAlDia = true;
    if (otro) { location.reload(); return false; }
    this.kakebo = kakeboActual();
    this.cambiar({ kakebos: lista, kakebo: this.kakebo });
    return true;
  }

  private async alCambiarSesion(sesion: Session | null) {
    const antes = this.estado.sesion?.user.id;
    this.cambiar({ sesion, correo: sesion?.user.email ?? null });
    ponerAutor(sesion?.user.id ?? null);
    if (sesion && sesion.user.id !== antes) {
      try {
        this.listaAlDia = false;
        if (!(await this.ponerKakebos())) return;
        const a = await this.s.arranque();
        if (a === 'listo') this.programar(0);
        else if (a === 'subir_todo') await this.vincular('subir');
        else if (a === 'bajar_todo') await this.vincular('bajar');
        else this.cambiar({ arranque: a });
      } catch (e) {
        this.cambiar({ error: traducir((e as Error).message) });
      }
    }
  }

  programar(ms: number) {
    if (!this.estado.sesion || !this.s.vinculado()) return;
    if (this.espera) clearTimeout(this.espera);
    this.espera = setTimeout(() => this.sincronizar(), ms);
  }

  async sincronizar(): Promise<void> {
    if (!this.estado.sesion || !this.s.vinculado()) return;
    if (this.ocupado) { this.otraVez = true; return; }
    this.ocupado = true;
    this.cambiar({ sincronizando: true });
    try {
      if (!this.listaAlDia && !(await this.ponerKakebos())) return;
      if (!this.kakebo) return;
      await this.s.sincronizar();
      const ultima = new Date().toISOString();
      this.mem.set('5duros-ultima', ultima);
      this.cambiar({ ultima, error: null });
    } catch (e) {
      this.cambiar({ error: traducir((e as Error).message) });
    } finally {
      this.ocupado = false;
      this.cambiar({ sincronizando: false });
      if (this.otraVez) { this.otraVez = false; this.programar(1000); }
    }
  }

  /** Primera conexión del dispositivo: subir lo de aquí o quedarse con lo de la nube. */
  async vincular(modo: 'subir' | 'bajar'): Promise<void> {
    this.ocupado = true;
    this.cambiar({ sincronizando: true, arranque: null });
    try {
      if (modo === 'subir') await this.s.vincularSubiendo();
      else await this.s.vincularBajando();
      const ultima = new Date().toISOString();
      this.mem.set('5duros-ultima', ultima);
      this.cambiar({ vinculado: true, ultima, error: null });
    } catch (e) {
      this.cambiar({ error: traducir((e as Error).message) });
    } finally {
      this.ocupado = false;
      this.cambiar({ sincronizando: false });
    }
  }

  async entrar(correo: string, clave: string): Promise<void> {
    const { error } = await nube().auth.signInWithPassword({ email: correo.trim(), password: clave });
    if (error) throw new Error(traducir(error.message));
  }

  /** Devuelve true si hace falta confirmar el correo. */
  async crearCuenta(correo: string, clave: string): Promise<boolean> {
    const { data, error } = await nube().auth.signUp({
      email: correo.trim(), password: clave,
      options: { emailRedirectTo: location.origin + location.pathname },
    });
    if (error) throw new Error(traducir(error.message));
    return !data.session;
  }

  async recuperar(correo: string): Promise<void> {
    const { error } = await nube().auth.resetPasswordForEmail(correo.trim(), { redirectTo: location.origin + location.pathname });
    if (error) throw new Error(traducir(error.message));
  }

  async cambiarClave(clave: string): Promise<void> {
    const { error } = await nube().auth.updateUser({ password: clave });
    if (error) throw new Error(traducir(error.message));
    this.cambiar({ recuperando: false });
  }

  cerrarRecuperacion(): void { this.cambiar({ recuperando: false }); }

  /** Abre otro Kakebo: cada uno tiene su base de datos local, así que se recarga la app. */
  cambiarKakebo(id: string): void {
    if (id === this.kakebo) return;
    ponerActual(id);
    location.reload();
  }

  /** Cierra la sesión; los datos de este dispositivo se quedan. */
  async salir(): Promise<void> {
    await nube().auth.signOut();
    ponerAutor(null);
    this.s.desvincular();
    this.cambiar({ vinculado: false, arranque: null, error: null });
  }

  /** Comprueba la contraseña sin cambiar de sesión (para desbloquear si falla Face ID). */
  async comprobarClave(clave: string): Promise<boolean> {
    const correo = this.estado.correo;
    if (!correo) return false;
    const { error } = await nube().auth.signInWithPassword({ email: correo, password: clave });
    return !error;
  }
}

let servicio: ServicioNube | null = null;
export function servicioNube(db: KakeboDB): ServicioNube {
  // El Kakebo abierto se fija al arrancar la app (main.tsx); cambiar de Kakebo recarga.
  servicio ??= new ServicioNube(db);
  return servicio;
}

export function useNube(srv: ServicioNube): EstadoNube {
  const [e, setE] = useState(srv.estado);
  useEffect(() => srv.escuchar(setE), [srv]);
  return e;
}
