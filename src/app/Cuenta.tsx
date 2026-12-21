/** Ajustes › Cuenta y nube, Bloqueo y Copia (F9.1, F9.3, F9.5). */
import { useState } from 'preact/hooks';
import type { Repo } from '../data/repo';
import { descifrar, esCifrada, type CopiaCifrada } from '../data/cifrado';
import { bloqueo } from './Bloqueo';
import { Ventana } from './piezas';
import { useNube, type ServicioNube } from './servicio';

function hace(iso: string | null): string {
  if (!iso) return 'nunca';
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  return new Date(iso).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function SeccionCuenta({ srv }: { srv: ServicioNube }) {
  const e = useNube(srv);
  const [abrir, setAbrir] = useState(false);
  return (
    <>
      <h2 class="titulo" style={{ fontSize: '16px' }}>Cuenta y sincronización</h2>
      <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {e.sesion ? (
          <>
            <div class="fila"><span>Cuenta</span><b style={{ overflowWrap: 'anywhere' }}>{e.correo}</b></div>
            <div class="fila">
              <span>Última sincronización</span>
              <span class="muted">{e.sincronizando ? 'Sincronizando…' : hace(e.ultima)}</span>
            </div>
            {e.error && <div class="aviso" role="alert">{e.error}</div>}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" class="btn sec" disabled={e.sincronizando} onClick={() => srv.sincronizar()}>Sincronizar ahora</button>
              <button type="button" class="btn sec" onClick={() => srv.salir()}>Cerrar sesión</button>
            </div>
            <div class="muted" style={{ fontSize: '12px' }}>Al cerrar sesión, los datos se quedan en este dispositivo pero dejan de sincronizarse.</div>
          </>
        ) : (
          <>
            <div class="muted" style={{ fontSize: '13px' }}>Con una cuenta, tus datos se guardan también en un servidor de la UE y se ven igual en el iPhone, el iPad y el ordenador. Sin cuenta, todo sigue funcionando solo en este dispositivo.</div>
            {e.error && <div class="aviso" role="alert">{e.error}</div>}
            <button type="button" class="btn" onClick={() => setAbrir(true)}>Entrar o crear cuenta</button>
          </>
        )}
      </div>
      {abrir && <Entrar srv={srv} onCerrar={() => setAbrir(false)} />}
    </>
  );
}

function Entrar({ srv, onCerrar }: { srv: ServicioNube; onCerrar: () => void }) {
  const [modo, setModo] = useState<'entrar' | 'crear' | 'olvido'>('entrar');
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const enviar = async () => {
    setError(null); setMsg(null); setOcupado(true);
    try {
      if (modo === 'entrar') { await srv.entrar(correo, clave); onCerrar(); }
      else if (modo === 'crear') {
        if (clave.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
        const confirmar = await srv.crearCuenta(correo, clave);
        if (confirmar) setMsg('Te he enviado un correo. Abre el enlace para confirmar la cuenta y después entra aquí con tu contraseña.');
        else onCerrar();
      } else {
        await srv.recuperar(correo);
        setMsg('Si existe la cuenta, te llegará un correo con un enlace para poner una contraseña nueva.');
      }
    } catch (x) { setError((x as Error).message); }
    setOcupado(false);
  };
  return (
    <Ventana titulo={modo === 'crear' ? 'Crear cuenta' : modo === 'olvido' ? 'Recuperar la cuenta' : 'Entrar'} onCerrar={onCerrar}>
      <label class="etq" for="c-correo">Correo</label>
      <input id="c-correo" class="campo" type="email" autoComplete="email" value={correo} onInput={(x) => setCorreo((x.target as HTMLInputElement).value)} />
      {modo !== 'olvido' && (
        <>
          <label class="etq" for="c-clave">Contraseña</label>
          <input id="c-clave" class="campo" type="password" autoComplete={modo === 'crear' ? 'new-password' : 'current-password'} value={clave}
            onInput={(x) => setClave((x.target as HTMLInputElement).value)} onKeyDown={(x) => x.key === 'Enter' && enviar()} />
        </>
      )}
      {error && <div class="aviso" role="alert">{error}</div>}
      {msg && <div class="aviso">{msg}</div>}
      <button type="button" class="btn" disabled={ocupado || !correo.includes('@') || (modo !== 'olvido' && !clave)} onClick={enviar}>
        {modo === 'crear' ? 'Crear cuenta' : modo === 'olvido' ? 'Enviar enlace' : 'Entrar'}
      </button>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', fontSize: '13px' }}>
        {modo !== 'entrar' && <button type="button" class="chip-btn" onClick={() => setModo('entrar')}>Ya tengo cuenta</button>}
        {modo !== 'crear' && <button type="button" class="chip-btn" onClick={() => setModo('crear')}>Crear una cuenta</button>}
        {modo === 'entrar' && <button type="button" class="chip-btn" onClick={() => setModo('olvido')}>He olvidado la contraseña</button>}
      </div>
    </Ventana>
  );
}

/** Primera conexión de un dispositivo que ya tenía datos y encuentra otros en la nube. */
export function PreguntaArranque({ srv }: { srv: ServicioNube }) {
  const [seguro, setSeguro] = useState(false);
  return (
    <Ventana titulo="Este dispositivo ya tiene datos" onCerrar={() => srv.salir()}>
      <div style={{ fontSize: '14px' }}>Tu cuenta ya tiene datos en la nube, y este dispositivo también tiene los suyos. ¿Con cuáles te quedas?</div>
      <button type="button" class="btn" onClick={() => srv.vincular('bajar')}>Usar los de la nube</button>
      <div class="muted" style={{ fontSize: '12px', marginTop: '-4px' }}>Se borran los datos de este dispositivo y se sustituyen por los de tu cuenta. Lo normal al añadir un dispositivo nuevo.</div>
      {seguro ? (
        <button type="button" class="btn sec" onClick={() => srv.vincular('subir')}>Sí, juntarlos</button>
      ) : (
        <button type="button" class="btn sec" onClick={() => setSeguro(true)}>Juntar los de aquí con los de la nube</button>
      )}
      <div class="muted" style={{ fontSize: '12px', marginTop: '-4px' }}>Sube también lo de este dispositivo. Puede dejar conceptos repetidos y meses duplicados.</div>
    </Ventana>
  );
}

export function NuevaClave({ srv }: { srv: ServicioNube }) {
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <Ventana titulo="Contraseña nueva" onCerrar={() => srv.cerrarRecuperacion()}>
      <label class="etq" for="n-clave">Escribe tu contraseña nueva (mínimo 8 caracteres)</label>
      <input id="n-clave" class="campo" type="password" autoComplete="new-password" value={clave} onInput={(x) => setClave((x.target as HTMLInputElement).value)} />
      {error && <div class="aviso" role="alert">{error}</div>}
      <button type="button" class="btn" disabled={clave.length < 8} onClick={async () => {
        try { await srv.cambiarClave(clave); } catch (x) { setError((x as Error).message); }
      }}>Guardar</button>
    </Ventana>
  );
}

export function SeccionBloqueo() {
  const [activo, setActivo] = useState(bloqueo.activo());
  const [min, setMin] = useState(bloqueo.minutos());
  const [error, setError] = useState<string | null>(null);
  if (!bloqueo.disponible()) return null;
  return (
    <>
      <h2 class="titulo" style={{ fontSize: '16px' }}>Bloqueo</h2>
      <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <label class="item" style={{ padding: '4px 0' }}>
          <span>Pedir Face ID, Touch ID o código <small class="muted" style={{ display: 'block' }}>Al abrir la app y al volver a ella. Se activa en cada dispositivo.</small></span>
          <input type="checkbox" checked={activo} style={{ width: '22px', height: '22px' }} onChange={async (x) => {
            const quiere = (x.target as HTMLInputElement).checked;
            setError(null);
            try {
              if (quiere) await bloqueo.activar();
              else if (await bloqueo.comprobar()) bloqueo.desactivar();
            } catch { setError('No se ha podido activar el bloqueo en este dispositivo.'); }
            setActivo(bloqueo.activo());
          }} />
        </label>
        {activo && (
          <div class="item" style={{ padding: '4px 0' }}>
            <label for="b-min">Bloquear tras</label>
            <select id="b-min" class="campo" style={{ width: 'auto', padding: '6px 10px' }} value={min}
              onChange={(x) => { const m = Number((x.target as HTMLSelectElement).value); bloqueo.setMinutos(m); setMin(m); }}>
              <option value={0}>Al salir</option>
              <option value={1}>1 minuto</option>
              <option value={5}>5 minutos</option>
              <option value={15}>15 minutos</option>
            </select>
          </div>
        )}
        {error && <div class="aviso" role="alert">{error}</div>}
      </div>
    </>
  );
}

export function SeccionCopia({ repo }: { repo: Repo }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pendiente, setPendiente] = useState<unknown>(null);
  const [cifrada, setCifrada] = useState<CopiaCifrada | null>(null);
  const [pass, setPass] = useState('');
  const descargar = async () => {
    const copia = await repo.exportar();
    const blob = new Blob([JSON.stringify(copia, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `5duros-copia-${copia.fecha.slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    setMsg('Copia descargada. Guárdala en Archivos, iCloud Drive o donde prefieras.');
  };
  const elegir = (x: Event) => {
    const f = (x.target as HTMLInputElement).files?.[0];
    if (!f) return;
    f.text().then((t) => { try { const j = JSON.parse(t); if (esCifrada(j)) setCifrada(j); else setPendiente(j); setMsg(null); } catch { setMsg('Este fichero no es una copia de 五Duros.'); } });
    (x.target as HTMLInputElement).value = '';
  };
  return (
    <>
      <h2 class="titulo" style={{ fontSize: '16px' }}>Copia de tus datos</h2>
      <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div class="muted" style={{ fontSize: '13px' }}>Un fichero con todos tus datos, en formato abierto (JSON). Además, con cuenta, cada noche se guarda una copia automática aparte.</div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" class="btn sec" onClick={descargar}>Descargar copia</button>
          <label class="btn sec" style={{ cursor: 'pointer' }}>
            Restaurar una copia
            <input type="file" accept="application/json,.json" class="oculto-visual" onChange={elegir} />
          </label>
        </div>
        {cifrada && (
          <div class="aviso" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span>Es una copia nocturna cifrada. Escribe la contraseña de la copia.</span>
            <input class="campo" type="password" value={pass} onInput={(x) => setPass((x.target as HTMLInputElement).value)} aria-label="Contraseña de la copia" />
            <span style={{ display: 'flex', gap: '8px' }}>
              <button type="button" class="chip-btn" onClick={() => { setCifrada(null); setPass(''); }}>Cancelar</button>
              <button type="button" class="btn sec" style={{ minHeight: '36px' }} disabled={!pass} onClick={async () => {
                try { setPendiente(await descifrar(cifrada, pass)); setCifrada(null); setPass(''); setMsg(null); } catch (x) { setMsg((x as Error).message); }
              }}>Abrir</button>
            </span>
          </div>
        )}
        {pendiente !== null && (
          <div class="aviso" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span>Se sustituirán los datos de este dispositivo por los de la copia. Si tienes cuenta, la copia se subirá y ganará a lo que haya en la nube.</span>
            <span style={{ display: 'flex', gap: '8px' }}>
              <button type="button" class="chip-btn" onClick={() => setPendiente(null)}>Cancelar</button>
              <button type="button" class="btn peligro" style={{ minHeight: '36px' }} onClick={async () => {
                try { const n = await repo.importar(pendiente); setMsg(`Copia restaurada: ${n} registros.`); } catch (x) { setMsg((x as Error).message); }
                setPendiente(null);
              }}>Restaurar</button>
            </span>
          </div>
        )}
        {msg && <div role="status" class="muted">{msg}</div>}
      </div>
    </>
  );
}
