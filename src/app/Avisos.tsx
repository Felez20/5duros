/** Ajustes › Avisos (F8, F10.4): preparar el mes, cerrarlo y cargo de tarjeta. */
import { useEffect, useState } from 'preact/hooks';
import { nube } from '../data/nube';
import { useNube, type ServicioNube } from './servicio';

const VAPID_PUBLICA = 'BCxGCbJkkgw9D2oqmGyMvpZlJs1QYDi0NhCA83jtwnFtoFe98rGdk1zC_KxqS4Ihqv41yrmrHFPPpOJpWdXkADs';
const TIPOS = [
  ['preparar', 'Preparar el mes', 'El primer lunes de cada mes, si aún no lo has preparado'],
  ['cerrar', 'Cerrar el mes', 'El primer lunes, si el mes anterior sigue abierto'],
  ['tarjeta', 'Cargo de tarjeta', 'El día del cargo de una compra a crédito pendiente'],
] as const;
type Prefs = Record<(typeof TIPOS)[number][0], boolean>;

const deB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const instalada = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const soporta = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function SeccionAvisos({ srv }: { srv: ServicioNube }) {
  const e = useNube(srv);
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Prefs>({ preparar: true, cerrar: true, tarjeta: true });
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!soporta()) return;
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then(async (s) => {
      if (!s || !e.sesion) return;
      const { data } = await nube().from('avisos').select('prefs').eq('endpoint', s.endpoint).maybeSingle();
      if (data) { setEndpoint(s.endpoint); setPrefs(data.prefs as Prefs); }
    }).catch(() => undefined);
  }, [e.sesion?.user.id]);

  const activar = async () => {
    setMsg(null); setOcupado(true);
    try {
      if ((await Notification.requestPermission()) !== 'granted') throw new Error('Has denegado los avisos. Puedes permitirlos en Ajustes del iPhone › Notificaciones › 五Duros.');
      const reg = await navigator.serviceWorker.ready;
      const s = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deB64url(VAPID_PUBLICA) }));
      const j = s.toJSON();
      const { error } = await nube().from('avisos').upsert({ endpoint: s.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth, prefs });
      if (error) throw new Error(error.message);
      setEndpoint(s.endpoint);
      setMsg('Avisos activados en este dispositivo.');
    } catch (x) { setMsg((x as Error).message); }
    setOcupado(false);
  };
  const desactivar = async () => {
    const reg = await navigator.serviceWorker.ready;
    const s = await reg.pushManager.getSubscription();
    if (s) { await nube().from('avisos').delete().eq('endpoint', s.endpoint); await s.unsubscribe(); }
    setEndpoint(null); setMsg('Avisos desactivados en este dispositivo.');
  };
  const cambiar = async (k: keyof Prefs, v: boolean) => {
    const p = { ...prefs, [k]: v };
    setPrefs(p);
    if (endpoint) await nube().from('avisos').update({ prefs: p }).eq('endpoint', endpoint);
  };
  const probar = async () => {
    setMsg(null);
    const { data, error } = await nube().functions.invoke('avisos', { body: { prueba: true } });
    setMsg(error ? 'No se ha podido enviar el aviso de prueba.' : `Aviso de prueba enviado a ${(data as { enviados: number }).enviados} dispositivo(s).`);
  };

  return (
    <>
      <h2 class="titulo" style={{ fontSize: '16px' }}>Avisos</h2>
      <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {!soporta() || (/iPhone|iPad/.test(navigator.userAgent) && !instalada()) ? (
          <div class="muted" style={{ fontSize: '13px' }}>En el iPhone y el iPad, los avisos solo funcionan con la app instalada (Safari › Compartir › Añadir a pantalla de inicio). Ábrela desde su icono y vuelve aquí.</div>
        ) : !e.sesion ? (
          <div class="muted" style={{ fontSize: '13px' }}>Los avisos necesitan la cuenta: entra en «Cuenta y sincronización».</div>
        ) : (
          <>
            {TIPOS.map(([k, n, d]) => (
              <label class="item" style={{ padding: '4px 0' }} key={k}>
                <span>{n} <small class="muted" style={{ display: 'block' }}>{d}</small></span>
                <input type="checkbox" checked={prefs[k]} style={{ width: '22px', height: '22px' }} onChange={(x) => cambiar(k, (x.target as HTMLInputElement).checked)} />
              </label>
            ))}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {endpoint ? (
                <>
                  <button type="button" class="btn sec" onClick={probar}>Enviar aviso de prueba</button>
                  <button type="button" class="btn sec" onClick={desactivar}>Desactivar en este dispositivo</button>
                </>
              ) : (
                <button type="button" class="btn" disabled={ocupado} onClick={activar}>Activar avisos en este dispositivo</button>
              )}
            </div>
            <div class="muted" style={{ fontSize: '12px' }}>Llegan por la mañana, hacia las 9.</div>
          </>
        )}
        {msg && <div role="status" class="muted">{msg}</div>}
      </div>
    </>
  );
}
