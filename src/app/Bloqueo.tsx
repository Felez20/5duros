/**
 * Bloqueo de la app con Face ID, Touch ID o el código del dispositivo (F9.3).
 * Usa una llave de acceso del propio dispositivo (WebAuthn): el sistema pide
 * la cara, la huella o el código, y si falla vuelve a pedirlo. Es una barrera
 * para quien coja el móvil desbloqueado; los datos los protege además el
 * cifrado del dispositivo y, en la nube, las reglas de acceso.
 */
import { useEffect, useState } from 'preact/hooks';
import { Logo } from './piezas';

const K_LLAVE = '5duros-bloqueo';
const K_MINUTOS = '5duros-bloqueo-min';

const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const azar = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export const bloqueo = {
  disponible: () => typeof PublicKeyCredential !== 'undefined' && !!navigator.credentials,
  activo: () => !!localStorage.getItem(K_LLAVE),
  minutos: () => Number(localStorage.getItem(K_MINUTOS) ?? '1'),
  setMinutos: (m: number) => localStorage.setItem(K_MINUTOS, String(m)),

  async activar(): Promise<void> {
    const c = (await navigator.credentials.create({
      publicKey: {
        challenge: azar(32),
        rp: { name: '五Duros', id: location.hostname },
        user: { id: azar(16), name: 'Bloqueo de 五Duros', displayName: 'Bloqueo de 五Duros' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;
    if (!c) throw new Error('No se ha podido activar.');
    localStorage.setItem(K_LLAVE, b64(c.rawId));
  },

  desactivar: () => localStorage.removeItem(K_LLAVE),

  async comprobar(): Promise<boolean> {
    const id = localStorage.getItem(K_LLAVE);
    if (!id) return true;
    try {
      const r = await navigator.credentials.get({
        publicKey: {
          challenge: azar(32), rpId: location.hostname, userVerification: 'required', timeout: 60_000,
          allowCredentials: [{ type: 'public-key', id: deB64(id) }],
        },
      });
      return !!r;
    } catch {
      return false;
    }
  },
};

/** true mientras la app debe mostrarse bloqueada. */
export function useBloqueada(): [boolean, () => void] {
  const [bloqueada, setBloqueada] = useState(bloqueo.activo());
  useEffect(() => {
    let oculta = 0;
    const f = () => {
      if (document.visibilityState === 'hidden') oculta = Date.now();
      else if (oculta && bloqueo.activo() && Date.now() - oculta >= bloqueo.minutos() * 60_000) setBloqueada(true);
    };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  return [bloqueada, () => setBloqueada(false)];
}

export function PantallaBloqueo({ onAbrir, conClave }: { onAbrir: () => void; conClave: ((clave: string) => Promise<boolean>) | null }) {
  const [error, setError] = useState<string | null>(null);
  const [verClave, setVerClave] = useState(false);
  const [clave, setClave] = useState('');
  const probar = async (callado = false) => {
    setError(null);
    if (await bloqueo.comprobar()) onAbrir();
    else if (!callado) setError('No se ha podido comprobar. Vuelve a intentarlo.');
  };
  // Algunos navegadores solo lo permiten tras tocar un botón: el primer intento va callado.
  useEffect(() => { probar(true); }, []);
  return (
    <div class="shell" style={{ alignItems: 'center', justifyContent: 'center', gap: '18px', padding: '24px', textAlign: 'center' }}>
      <Logo size={40} />
      <div class="muted">五Duros está bloqueada</div>
      <button type="button" class="btn" style={{ minWidth: '220px' }} onClick={() => probar()}>Desbloquear</button>
      {error && <div class="aviso" role="alert">{error}</div>}
      {conClave && !verClave && <button type="button" class="chip-btn" onClick={() => setVerClave(true)}>Usar la contraseña de la cuenta</button>}
      {conClave && verClave && (
        <div style={{ display: 'flex', gap: '6px', width: '100%', maxWidth: '320px' }}>
          <input class="campo" type="password" autoComplete="current-password" placeholder="Contraseña" aria-label="Contraseña" value={clave}
            onInput={(e) => setClave((e.target as HTMLInputElement).value)} />
          <button type="button" class="btn sec" disabled={!clave} onClick={async () => {
            if (await conClave(clave)) onAbrir(); else setError('Contraseña incorrecta.');
          }}>Abrir</button>
        </div>
      )}
    </div>
  );
}
