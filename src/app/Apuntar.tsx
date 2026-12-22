/**
 * Apuntar un gasto (F3.1, D3): importe, concepto y Guardar. Fecha de hoy por
 * defecto, descripción opcional. Tras guardar queda lista para el siguiente.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { addDays, type LocalDate } from '../core/calendar';
import { formatEuros, parseEuros, type Cents } from '../core/money';
import type { Concepto } from '../data/db';
import type { Repo } from '../data/repo';
import { CATEGORIA, capital, diaCorto } from './textos';
import { Euros, RejillaConceptos, Ventana } from './piezas';
import type { Monedero } from './vista';
import { AMBITO } from './textos';

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'];
const MAX = 99_999_99;

type Modo = 'gasto' | 'credito' | 'ingreso';

interface ApuntarProps {
  repo: Repo;
  conceptos: Concepto[];
  hoy: LocalDate;
  monedero: (fecha: LocalDate) => Monedero;
  redondeo: boolean;
  teclado: boolean;
  puedeApuntar: (fecha: LocalDate) => string | null;
}

export function Apuntar(p: ApuntarProps) {
  const [modo, setModo] = useState<Modo>('gasto');
  const selector = (
    <div class="seg" role="group" aria-label="Qué apuntar">
      {([['gasto', 'Gasto'], ['credito', 'Crédito'], ['ingreso', 'Ingreso']] as const).map(([k, n]) => (
        <button type="button" key={k} aria-pressed={modo === k} onClick={() => setModo(k)}>{n}</button>
      ))}
    </div>
  );
  if (modo === 'gasto') return <ApuntarGasto {...p} selector={selector} />;
  return (
    <div class="col" style={{ gap: '10px', overflowY: 'auto', padding: p.teclado ? '12px 14px' : undefined }}>
      {selector}
      {modo === 'credito' ? <ApuntarCredito {...p} /> : <ApuntarIngreso {...p} />}
    </div>
  );
}

function leerImporte(t: string): Cents {
  try { return t.trim() ? parseEuros(t) : 0; } catch { return 0; }
}

function ApuntarCredito({ repo, hoy, puedeApuntar }: ApuntarProps) {
  const [fecha, setFecha] = useState<LocalDate>(hoy);
  const [tarjeta, setTarjeta] = useState('');
  const [concepto, setConcepto] = useState('');
  const [cargo, setCargo] = useState<LocalDate>(addDays(hoy, 30));
  const [imp, setImp] = useState('');
  const [int, setInt] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const importe = leerImporte(imp);
  const guardar = async () => {
    const bloqueo = puedeApuntar(fecha);
    if (bloqueo) { setError(bloqueo); return; }
    try {
      await repo.apuntarCompra({ fecha, tarjeta: tarjeta.trim() || 'Tarjeta', concepto: concepto.trim(), diaCargo: cargo, interes: leerImporte(int), importe });
      setMsg('Compra apuntada ✓ La verás en Ver › Mes hasta que decidas cómo pagarla.');
      setConcepto(''); setImp(''); setInt(''); setError(null);
    } catch (e) { setError((e as Error).message); setMsg(null); }
  };
  return (
    <>
      <div class="muted" style={{ fontSize: '13px' }}>Compra con tarjeta de crédito: no resta del monedero hasta que decidas si la pagas como gasto del mes o como gasto fijo del mes del cargo.</div>
      <label class="etq">Concepto<input class="campo" value={concepto} placeholder="Por ejemplo: lavadora" onInput={(e) => setConcepto((e.target as HTMLInputElement).value)} /></label>
      <label class="etq">Importe<input class="campo" inputMode="decimal" value={imp} placeholder="0,00" onInput={(e) => setImp((e.target as HTMLInputElement).value)} /></label>
      <label class="etq">Tarjeta<input class="campo" value={tarjeta} placeholder="Por ejemplo: Visa" onInput={(e) => setTarjeta((e.target as HTMLInputElement).value)} /></label>
      <div style={{ display: 'flex', gap: '8px' }}>
        <label class="etq" style={{ flex: 1 }}>Fecha de compra<input class="campo" type="date" value={fecha} max={hoy} onInput={(e) => setFecha((e.target as HTMLInputElement).value as LocalDate)} /></label>
        <label class="etq" style={{ flex: 1 }}>Día del cargo<input class="campo" type="date" value={cargo} onInput={(e) => setCargo((e.target as HTMLInputElement).value as LocalDate)} /></label>
      </div>
      <label class="etq">Intereses (si los hay)<input class="campo" inputMode="decimal" value={int} placeholder="0,00" onInput={(e) => setInt((e.target as HTMLInputElement).value)} /></label>
      {error && <div class="aviso" role="alert">{error}</div>}
      {msg && <div class="aviso">{msg}</div>}
      <button type="button" class="btn" disabled={!concepto.trim() || importe <= 0 || !fecha || !cargo} onClick={guardar}>Apuntar compra a crédito</button>
    </>
  );
}

const DESTINOS = [['mes_siguiente', 'Para el mes siguiente'], ['hucha', 'A la hucha'], ['ahorro', 'Directo al ahorro']] as const;

function ApuntarIngreso({ repo, hoy, puedeApuntar }: ApuntarProps) {
  const [fecha, setFecha] = useState<LocalDate>(hoy);
  const [concepto, setConcepto] = useState('');
  const [imp, setImp] = useState('');
  const [destino, setDestino] = useState<(typeof DESTINOS)[number][0]>('mes_siguiente');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const importe = leerImporte(imp);
  const guardar = async () => {
    const bloqueo = puedeApuntar(fecha);
    if (bloqueo) { setError(bloqueo); return; }
    try {
      await repo.apuntarIngresoInesperado({ fecha, concepto: concepto.trim(), importe, destino });
      setMsg('Ingreso apuntado ✓');
      setConcepto(''); setImp(''); setError(null);
    } catch (e) { setError((e as Error).message); setMsg(null); }
  };
  return (
    <>
      <div class="muted" style={{ fontSize: '13px' }}>Un ingreso que no esperabas (un regalo, una devolución…). No cambia el presupuesto de este mes: decide adónde va.</div>
      <label class="etq">Concepto<input class="campo" value={concepto} placeholder="Por ejemplo: devolución de Hacienda" onInput={(e) => setConcepto((e.target as HTMLInputElement).value)} /></label>
      <label class="etq">Importe<input class="campo" inputMode="decimal" value={imp} placeholder="0,00" onInput={(e) => setImp((e.target as HTMLInputElement).value)} /></label>
      <label class="etq">Fecha<input class="campo" type="date" value={fecha} max={hoy} onInput={(e) => setFecha((e.target as HTMLInputElement).value as LocalDate)} /></label>
      <div class="seg" role="group" aria-label="Destino">
        {DESTINOS.map(([k, n]) => <button type="button" key={k} aria-pressed={destino === k} onClick={() => setDestino(k)} style={{ fontSize: '12px' }}>{n}</button>)}
      </div>
      {error && <div class="aviso" role="alert">{error}</div>}
      {msg && <div class="aviso">{msg}</div>}
      <button type="button" class="btn" disabled={!concepto.trim() || importe <= 0 || !fecha} onClick={guardar}>Apuntar ingreso</button>
    </>
  );
}

function ApuntarGasto({
  repo,
  conceptos,
  hoy,
  monedero,
  redondeo,
  teclado,
  puedeApuntar,
  selector,
}: {
  selector: preact.JSX.Element;
  repo: Repo;
  conceptos: Concepto[];
  hoy: LocalDate;
  monedero: (fecha: LocalDate) => Monedero;
  redondeo: boolean;
  /** true en iPhone: teclado numérico en pantalla. false: campo de texto e Intro. */
  teclado: boolean;
  puedeApuntar: (fecha: LocalDate) => string | null;
}) {
  const [cents, setCents] = useState<Cents>(0);
  const [texto, setTexto] = useState('');
  const [concepto, setConcepto] = useState<string | null>(null);
  const [fecha, setFecha] = useState<LocalDate>(hoy);
  const [desc, setDesc] = useState('');
  const [verDesc, setVerDesc] = useState(false);
  const [mas, setMas] = useState(false);
  const [tecladoAbierto, setTecladoAbierto] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => setFecha(hoy), [hoy]);

  let importe: Cents = cents;
  if (!teclado) {
    try {
      importe = texto.trim() ? parseEuros(texto) : 0;
    } catch {
      importe = 0;
    }
  }
  const bloqueo = puedeApuntar(fecha);
  const listo = importe > 0 && importe <= MAX && concepto !== null && !bloqueo;
  const m = monedero(fecha);
  const sel = conceptos.find((c) => c.id === concepto);

  const pulsar = (k: string) => {
    setAviso(null);
    setCents((c) => {
      const n = k === '⌫' ? Math.floor(c / 10) : k === '00' ? c * 100 : c * 10 + Number(k);
      return n > MAX ? c : n;
    });
  };

  const guardar = async () => {
    if (!listo || !concepto) return;
    try {
      await repo.apuntarGasto({ fecha, importe, concepto_id: concepto, descripcion: desc });
      setAviso(`Guardado: ${formatEuros(importe)} en ${sel?.nombre ?? ''}`);
      setCents(0);
      setTexto('');
      setConcepto(null);
      setDesc('');
      setVerDesc(false);
      setError(null);
      input.current?.focus();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const fechaTxt = fecha === hoy ? `Hoy, ${diaCorto(fecha)}` : fecha === addDays(hoy, -1) ? `Ayer, ${diaCorto(fecha)}` : capital(diaCorto(fecha));

  return (
    <div class={teclado ? 'apuntar-movil' : 'col'} style={teclado ? undefined : { gap: '10px' }}>
      <div class="ap-arriba">
      {selector}

      <div class="fila">
        <span class="muted" style={{ fontSize: '13px' }}>Monedero de la semana</span>
        {m.quedan === null ? (
          <span class="muted">Presupuesto pendiente</span>
        ) : (
          <b class="quedan">Quedan <Euros c={m.quedan} redondeo={redondeo} /></b>
        )}
      </div>

      <div class="importe">
        <div class="fecha">
          <button type="button" aria-label="Día anterior" onClick={() => setFecha(addDays(fecha, -1))}>‹</button>
          <span>{fechaTxt}</span>
          <button type="button" aria-label="Día siguiente" disabled={fecha >= hoy} onClick={() => setFecha(addDays(fecha, 1))}>›</button>
        </div>
        {teclado ? (
          <button type="button" class={`valor valor-btn${tecladoAbierto ? ' activo' : ''}`} aria-expanded={tecladoAbierto}
            aria-label={`Importe ${formatEuros(cents)}. ${tecladoAbierto ? 'Cerrar' : 'Abrir'} teclado`}
            onClick={() => setTecladoAbierto(!tecladoAbierto)}>
            {formatEuros(cents).replace(' €', '')} <small>€</small>
          </button>
        ) : (
          <label style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
            <span class="oculto-visual">Importe en euros</span>
            <input
              ref={input}
              value={texto}
              inputMode="decimal"
              placeholder="0,00"
              autoFocus
              onInput={(e) => { setTexto((e.target as HTMLInputElement).value.replace(/[^0-9.,]/g, '')); setAviso(null); }}
              onKeyDown={(e) => e.key === 'Enter' && guardar()}
            />
            <span class="muted">€</span>
          </label>
        )}
      </div>

      {bloqueo && <div class="aviso">{bloqueo}</div>}
      </div>

      <div class="ap-medio">
        <RejillaConceptos conceptos={conceptos} elegido={concepto} onElegir={(id) => { setConcepto(id); setAviso(null); setTecladoAbierto(false); if (!teclado) input.current?.focus(); }} />
        <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
          <button type="button" class="concepto mas" style={{ flex: 1 }} onClick={() => setMas(true)}>Más conceptos…</button>
          {!verDesc && <button type="button" class="concepto mas" style={{ flex: 1 }} onClick={() => setVerDesc(true)}>+ Descripción</button>}
        </div>
        {verDesc && (
          <input class="campo" style={{ marginTop: '8px' }} aria-label="Descripción (opcional)" placeholder="Descripción (opcional)" value={desc} maxLength={120} autoFocus
            onInput={(e) => setDesc((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => e.key === 'Enter' && guardar()} />
        )}
      </div>

      <div class="ap-abajo">
      {teclado && tecladoAbierto && (
        <div class="teclado-caja">
          <button type="button" class="teclado-cerrar" onClick={() => setTecladoAbierto(false)}>Ocultar teclado ⌄</button>
          <div class="teclado">
            {TECLAS.map((k) => (
              <button type="button" key={k} aria-label={k === '⌫' ? 'Borrar' : k} onClick={() => pulsar(k)}>{k}</button>
            ))}
          </div>
        </div>
      )}

      <button type="button" class="btn" disabled={!listo} onClick={guardar}>
        {sel ? `Guardar en ${sel.nombre}` : aviso ? 'Guardado ✓' : 'Guardar'}
      </button>
      <div class="oculto-visual" role="status">{aviso ?? ''}</div>
      {error && <div class="aviso" role="alert">{error}</div>}
      </div>

      {mas && (
        <MasConceptos
          repo={repo}
          conceptos={conceptos}
          onElegir={(id) => { setConcepto(id); setMas(false); }}
          onCerrar={() => setMas(false)}
        />
      )}
    </div>
  );
}

/** «Más…»: conceptos ocultos y crear uno nuevo al vuelo. */
function MasConceptos({ repo, conceptos, onElegir, onCerrar }: {
  repo: Repo; conceptos: Concepto[]; onElegir: (id: string) => void; onCerrar: () => void;
}) {
  const [nombre, setNombre] = useState('');
  const [nombreCa, setNombreCa] = useState('');
  const [ambito, setAmbito] = useState<keyof typeof CATEGORIA>('supervivencia');
  const [error, setError] = useState<string | null>(null);
  const ocultos = conceptos.filter((c) => c.oculto && c.ambito !== 'fijo');
  const crear = async () => {
    try {
      const c = await repo.crearConcepto(nombre, ambito, nombreCa);
      onElegir(c.id);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Ventana titulo="Más conceptos" onCerrar={onCerrar} hoja>
      {ocultos.length > 0 && (
        <>
          <div class="muted" style={{ fontSize: '13px' }}>Conceptos ocultos</div>
          <div class="rejilla">
            {ocultos.map((c) => (
              <button type="button" class="concepto" key={c.id} onClick={() => onElegir(c.id)}>
                {c.nombre}<br /><small class="muted">{AMBITO[c.ambito]}</small>
              </button>
            ))}
          </div>
        </>
      )}
      <div class="muted" style={{ fontSize: '13px', marginTop: '6px' }}>Concepto nuevo</div>
      <input class="campo" aria-label="Nombre en castellano" placeholder="Nombre en castellano" value={nombre} maxLength={40} onInput={(e) => setNombre((e.target as HTMLInputElement).value)} />
      <input class="campo" aria-label="Nombre en catalán" placeholder="Nombre en catalán" value={nombreCa} maxLength={40} lang="ca" onInput={(e) => setNombreCa((e.target as HTMLInputElement).value)} />
      <div class="muted" style={{ fontSize: '12px' }}>Basta con uno. Si escribes los dos, cada idioma muestra el suyo.</div>
      <div class="seg" role="group" aria-label="Categoría">
        {(Object.keys(CATEGORIA) as (keyof typeof CATEGORIA)[]).map((k) => (
          <button type="button" key={k} aria-pressed={ambito === k} onClick={() => setAmbito(k)} style={{ fontSize: '12px', padding: '8px 4px' }}>{CATEGORIA[k]}</button>
        ))}
      </div>
      {error && <div class="aviso" role="alert">{error}</div>}
      <button type="button" class="btn" disabled={!nombre.trim() && !nombreCa.trim()} onClick={crear}>Crear y elegir</button>
    </Ventana>
  );
}
