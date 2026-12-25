/**
 * 五Duros en modo tinta (Mudita Kompakt, decisiones K1 y K2): solo lo del día a
 * día. Monedero, apuntar en dos pasos, gastos de hoy, la semana y cambiar de
 * Kakebo. Preparar y cerrar el mes, informes y ajustes siguen en el iPhone, el
 * iPad y el ordenador. Usa los mismos cálculos, datos y sincronización que la
 * app principal; solo cambia la pantalla.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { addDays, firstUsableMonth, formatDate, monthOfDate, todayInMadrid, type LocalDate } from '../core/calendar';
import { formatEuros, type Cents } from '../core/money';
import { CATEGORIES, type Category } from '../core/month';
import { presupuestoDe, salidasHucha } from '../data/cuentas';
import { mesId, type Concepto, type Gasto } from '../data/db';
import { nombreVisible } from '../data/kakebos';
import { nube } from '../data/nube';
import { Repo, useLive } from '../data/repo';
import { servicioNube, useNube, type ServicioNube } from '../app/servicio';
import { CATEGORIA, MESES, capital, diaCorto } from '../app/textos';
import { toExpenses, vistaMes, vistaSemana, type PresuFn } from '../app/vista';
import { crearBloqueo, codigoValido } from './codigo';
import { esApk } from './modo';
import { conceptosDe, gastosDelDia, paginar, porcentajeGastado, pulsarTecla } from './logica';

type Pantalla = 'monedero' | 'importe' | 'concepto' | 'guardado' | 'hoy' | 'semana' | 'kakebo' | 'codigo';

interface Borrador {
  cents: Cents;
  concepto: string | null;
  desc: string;
  fecha: LocalDate;
  /** Si se está corrigiendo un gasto: su id y la pantalla a la que volver. */
  editId?: string;
}

const bloqueo = crearBloqueo();

/**
 * Botón ← del teléfono: vuelve a la pantalla anterior. En el monedero (o al
 * entrar y con la app bloqueada) deja la app en segundo plano, como las demás.
 */
let alAtras: (() => boolean) | null = null;
function useBotonAtras(): void {
  useEffect(() => {
    if (!esApk()) return;
    let quitar: { remove: () => Promise<void> } | null = null;
    let vivo = true;
    import('@capacitor/app').then(({ App }) =>
      App.addListener('backButton', () => { if (!alAtras?.()) App.minimizeApp(); }).then((h) => { if (vivo) quitar = h; else h.remove(); }),
    ).catch(() => undefined);
    return () => { vivo = false; quitar?.remove(); };
  }, []);
}
const MINUTOS_BLOQUEO = 1;

const eur = (c: Cents) => formatEuros(c);
const fechaLarga = (f: LocalDate) => `${capital(diaCorto(f))} de ${MESES[Number(f.slice(5, 7)) - 1]}`;
const fechaCorta = (f: LocalDate) => `${capital(diaCorto(f).slice(0, 3))} ${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1].slice(0, 3)}`;

/* ——— Iconos de línea, propios ——— */

const ICONOS: Record<Category | 'volver' | 'sig' | 'mas' | 'ok' | 'abajo' | 'borrar', preact.JSX.Element> = {
  supervivencia: <><path d="M3 11h18a9 9 0 0 1-18 0z" /><path d="M9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4" /></>,
  ocio: <><path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" /><path d="M16 10h2a2 2 0 0 1 0 4h-2" /></>,
  cultura: <><path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2" /><path d="M19 19v2H6" /></>,
  extras: <><path d="M3 8h18v4H3z" /><path d="M5 12v9h14v-9M12 8v13" /><path d="M12 8c-2-4-6-4-6-1s6 1 6 1c2-4 6-4 6-1s-6 1-6 1" /></>,
  volver: <path d="M15 5l-7 7 7 7" />,
  sig: <path d="M9 5l7 7-7 7" />,
  mas: <path d="M12 5v14M5 12h14" />,
  ok: <path d="M5 12l5 5 9-10" />,
  abajo: <path d="M6 9l6 6 6-6" />,
  borrar: <><path d="M21 5H9l-6 7 6 7h12z" /><path d="M12 9l6 6M18 9l-6 6" /></>,
};

function Icono({ n, tam = 1.625, grosor = 2 }: { n: keyof typeof ICONOS; tam?: number; grosor?: number }) {
  return (
    <svg width={`${tam}rem`} height={`${tam}rem`} viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width={grosor}
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICONOS[n]}</svg>
  );
}

function Cabecera({ titulo, onVolver, dato, fuerte }: { titulo: string; onVolver: () => void; dato?: string; fuerte?: boolean }) {
  return (
    <div class="t-cab">
      <button type="button" class="t-volver" aria-label="Volver" onClick={onVolver}><Icono n="volver" grosor={2.5} /></button>
      <h1>{titulo}</h1>
      {dato && <span class={`dato${fuerte ? ' fuerte' : ''}`}>{dato}</span>}
    </div>
  );
}

function Caja({ children, etiqueta }: { children: ComponentChildren; etiqueta: string }) {
  return <main class="tinta" aria-label={etiqueta}>{children}</main>;
}

/* ——— Raíz ——— */

function useHoy(): LocalDate {
  const [hoy, setHoy] = useState(todayInMadrid());
  useEffect(() => {
    const f = () => setHoy(todayInMadrid());
    const id = setInterval(f, 30_000);
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f); };
  }, []);
  return hoy;
}

function useBloqueadaTinta(): [boolean, (v: boolean) => void] {
  const [bloqueada, setBloqueada] = useState(bloqueo.activo());
  useEffect(() => {
    let oculta = 0;
    const f = () => {
      if (document.visibilityState === 'hidden') oculta = Date.now();
      else if (oculta && bloqueo.activo() && Date.now() - oculta >= MINUTOS_BLOQUEO * 60_000) setBloqueada(true);
    };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  return [bloqueada, setBloqueada];
}

export function Tinta({ repo }: { repo: Repo }) {
  const srv = servicioNube(repo.db);
  const e = useNube(srv);
  const [sesionLeida, setSesionLeida] = useState(false);
  useEffect(() => { nube().auth.getSession().finally(() => setSesionLeida(true)); }, []);
  const [bloqueada, setBloqueada] = useBloqueadaTinta();
  useBotonAtras();

  if (!sesionLeida) return <Caja etiqueta="Cargando"><div class="t-centro"><div class="t-logo">五Duros</div></div></Caja>;
  if (!e.sesion) return <Entrar srv={srv} />;
  if (bloqueada) return <Bloqueo srv={srv} onAbrir={() => setBloqueada(false)} />;
  if (e.arranque === 'preguntar') return <PreguntaArranque srv={srv} />;
  return <Principal repo={repo} srv={srv} onBloquear={() => setBloqueada(true)} />;
}

function Principal({ repo, srv, onBloquear }: { repo: Repo; srv: ServicioNube; onBloquear: () => void }) {
  const hoy = useHoy();
  const [pantalla, setPantalla] = useState<Pantalla>('monedero');
  const [borrador, setBorrador] = useState<Borrador>({ cents: 0, concepto: null, desc: '', fecha: hoy });
  const [volverA, setVolverA] = useState<Pantalla>('monedero');
  const [guardado, setGuardado] = useState<{ gasto: Gasto; antes: Borrador } | null>(null);
  const [dia, setDia] = useState<LocalDate>(hoy);
  const [semana, setSemana] = useState<LocalDate>(hoy);

  const conceptos = useLive(() => repo.conceptos());
  const gastos = useLive(() => repo.gastos());
  const ajustes = useLive(() => repo.ajustes());
  const datos = useLive(() => repo.datos());

  const mapa = useMemo(() => new Map((conceptos ?? []).map((c) => [c.id, c])), [conceptos]);
  const expenses = useMemo(() => toExpenses(gastos ?? [], mapa), [gastos, mapa]);

  // Botón ← del teléfono: adónde vuelve cada pantalla.
  useEffect(() => {
    const anterior: Partial<Record<Pantalla, Pantalla>> = {
      importe: volverA, concepto: 'importe', guardado: 'monedero', hoy: 'monedero', semana: 'monedero', kakebo: 'monedero', codigo: 'kakebo',
    };
    alAtras = () => { const a = anterior[pantalla]; if (!a) return false; setPantalla(a); return true; };
    return () => { alAtras = null; };
  }, [pantalla, volverA]);

  // La pantalla siempre arriba al cambiar (por si el teclado la movió).
  useEffect(() => { window.scrollTo(0, 0); }, [pantalla]);

  if (!conceptos || !gastos || !ajustes || !datos) {
    return <Caja etiqueta="Cargando"><div class="t-centro"><div class="t-logo">五Duros</div></div></Caja>;
  }

  const presupuesto: PresuFn = (f) => {
    const m = monthOfDate(f);
    const id = mesId(m.year, m.month);
    const b = presupuestoDe(datos, id);
    return b ? { base: b.available - b.fromPiggy, salidas: salidasHucha(datos, id) } : null;
  };
  const inicio = firstUsableMonth(hoy).start;
  const puedeApuntar = (f: LocalDate) =>
    !ajustes.modoPrueba && f < inicio ? `Tu primer mes empieza el lunes ${formatDate(inicio)}. Hasta entonces solo se prepara la app.` : null;
  const monedero = (f: LocalDate) => vistaSemana(expenses, f, presupuesto).monedero;

  const apuntarNuevo = (desde: Pantalla) => {
    setBorrador({ cents: 0, concepto: null, desc: '', fecha: hoy });
    setVolverA(desde);
    setPantalla('importe');
  };
  const corregir = (g: Gasto) => {
    setBorrador({ cents: g.importe, concepto: g.concepto_id, desc: g.descripcion, fecha: g.fecha, editId: g.id });
    setVolverA('hoy');
    setPantalla('importe');
  };

  switch (pantalla) {
    case 'importe':
      return (
        <Importe borrador={borrador} quedan={borrador.editId ? null : monedero(borrador.fecha).quedan}
          bloqueo={puedeApuntar(borrador.fecha)}
          onCambiar={(cents) => setBorrador({ ...borrador, cents })}
          onVolver={() => setPantalla(volverA)} onSeguir={() => setPantalla('concepto')} />
      );
    case 'concepto':
      return (
        <ConceptoPaso repo={repo} conceptos={conceptos} borrador={borrador}
          onCambiar={setBorrador} onVolver={() => setPantalla('importe')}
          onGuardado={(g) => { setGuardado({ gasto: g, antes: borrador }); setPantalla('guardado'); }}
          onCorregido={() => { setDia(borrador.fecha); setPantalla('hoy'); }} />
      );
    case 'guardado':
      return guardado ? (
        <Guardado gasto={guardado.gasto} concepto={mapa.get(guardado.gasto.concepto_id)} quedan={monedero(guardado.gasto.fecha).quedan}
          onOtro={() => apuntarNuevo(volverA)} onMonedero={() => setPantalla('monedero')}
          onDeshacer={async () => {
            await repo.borrarGasto(guardado.gasto.id);
            setBorrador(guardado.antes);
            setGuardado(null);
            setPantalla('concepto');
          }} />
      ) : null;
    case 'hoy':
      return (
        <Hoy gastos={gastos} conceptos={mapa} dia={dia} hoy={hoy} onDia={setDia}
          onVolver={() => setPantalla('monedero')} onCorregir={corregir} onApuntar={() => apuntarNuevo('hoy')} />
      );
    case 'semana':
      return <Semana vista={vistaSemana(expenses, semana, presupuesto)} hoy={hoy} onSemana={setSemana} onVolver={() => setPantalla('monedero')} />;
    case 'kakebo':
      return <Kakebo srv={srv} quedan={monedero(hoy).quedan} onVolver={() => setPantalla('monedero')} onCodigo={() => setPantalla('codigo')} onBloquear={onBloquear} />;
    case 'codigo':
      return <PonerCodigo onListo={() => setPantalla('kakebo')} />;
    default:
      return (
        <Monedero srv={srv} hoy={hoy} vista={vistaSemana(expenses, hoy, presupuesto)} disponible={vistaMes(expenses, hoy, presupuesto).disponible}
          onApuntar={() => apuntarNuevo('monedero')} onHoy={() => { setDia(hoy); setPantalla('hoy'); }}
          onSemana={() => { setSemana(hoy); setPantalla('semana'); }} onKakebo={() => setPantalla('kakebo')} />
      );
  }
}

/* ——— 1 · Monedero ——— */

function Monedero({ srv, hoy, vista, disponible, onApuntar, onHoy, onSemana, onKakebo }: {
  srv: ServicioNube; hoy: LocalDate; vista: ReturnType<typeof vistaSemana>; disponible: Cents | null;
  onApuntar: () => void; onHoy: () => void; onSemana: () => void; onKakebo: () => void;
}) {
  const e = useNube(srv);
  const actual = e.kakebos.find((k) => k.id === e.kakebo);
  const m = vista.monedero;
  return (
    <Caja etiqueta="Monedero">
      <div class="t-cab">
        <div class="t-logo" role="img" aria-label="Cinco Duros">五Duros</div>
        <button type="button" class="t-btn peq" onClick={onKakebo} aria-label={`Kakebo: ${actual ? nombreVisible(actual) : 'Kakebo'}. Cambiar o ver la cuenta`}>
          {actual ? nombreVisible(actual) : 'Kakebo'} <Icono n="abajo" tam={1.125} grosor={2.5} />
        </button>
      </div>
      <div class="t-fecha">{fechaLarga(hoy)} · Semana {vista.week.index}</div>
      {m.quedan === null ? (
        <>
          <div class="t-etq" style={{ marginTop: '2.25rem' }}>Monedero de la semana</div>
          <div class="serif t-media">Pendiente</div>
          <div style={{ marginTop: '0.625rem', fontSize: '1.1875rem' }}>Gastado esta semana: {eur(m.gastado)}</div>
        </>
      ) : (
        <>
          <div class="t-etq" style={{ marginTop: '2.25rem' }}>Quedan esta semana</div>
          <div class="serif t-grande">{eur(m.quedan)}</div>
          <div style={{ marginTop: '0.625rem', fontSize: '1.1875rem' }}>de {eur(m.inicio ?? 0)} · gastado {eur(m.gastado)}</div>
          <div class="t-barra" role="img" aria-label={`Gastado el ${porcentajeGastado(m.inicio, m.gastado)} % del monedero`}>
            <div style={{ width: `${porcentajeGastado(m.inicio, m.gastado)}%` }} />
          </div>
        </>
      )}
      {disponible !== null && (
        <div class="t-linea" style={{ marginTop: '1.875rem' }}>
          <span>Disponible en {MESES[vista.month.month - 1]}</span>
          <b>{eur(disponible)}</b>
        </div>
      )}
      <div class="crece" />
      <div class="t-pila">
        <button type="button" class="t-btn negro" onClick={onApuntar}><Icono n="mas" tam={1.875} grosor={2.5} />Apuntar gasto</button>
        <div class="t-dos">
          <button type="button" class="t-btn sec" onClick={onHoy}>Hoy</button>
          <button type="button" class="t-btn sec" onClick={onSemana}>Semana</button>
        </div>
      </div>
    </Caja>
  );
}

/* ——— 2 · Importe ——— */

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', '⌫'];

function Importe({ borrador, quedan, bloqueo: aviso, onCambiar, onVolver, onSeguir }: {
  borrador: Borrador; quedan: Cents | null; bloqueo: string | null;
  onCambiar: (c: Cents) => void; onVolver: () => void; onSeguir: () => void;
}) {
  const c = borrador.cents;
  return (
    <Caja etiqueta="Apuntar: importe">
      <Cabecera titulo={borrador.editId ? 'Corregir gasto' : 'Apuntar gasto'} onVolver={onVolver} dato={fechaCorta(borrador.fecha)} />
      <div style={{ paddingTop: '1.375rem' }}>Importe</div>
      <div class="t-importe" aria-live="polite">
        <span class="serif">{eur(c).replace(' €', '')}</span><span>€</span>
      </div>
      {quedan !== null && <div style={{ paddingTop: '0.5rem', fontSize: '1.125rem' }}>Quedarán {eur(quedan - c)} esta semana</div>}
      {aviso && <div class="t-aviso" style={{ marginTop: '0.75rem' }}>{aviso}</div>}
      <div class="crece" />
      <div class="t-teclado">
        {TECLAS.map((k) => (
          <button type="button" key={k} aria-label={k === '⌫' ? 'Borrar' : k} onClick={() => onCambiar(pulsarTecla(c, k))}>
            {k === '⌫' ? <Icono n="borrar" tam={2.125} /> : k}
          </button>
        ))}
      </div>
      <button type="button" class="t-btn negro" style={{ marginTop: '1rem' }} disabled={c <= 0 || !!aviso} onClick={onSeguir}>Siguiente: concepto</button>
    </Caja>
  );
}

/* ——— 3 · Concepto ——— */

const POR_PAGINA = 6;

function ConceptoPaso({ repo, conceptos, borrador, onCambiar, onVolver, onGuardado, onCorregido }: {
  repo: Repo; conceptos: Concepto[]; borrador: Borrador;
  onCambiar: (b: Borrador) => void; onVolver: () => void; onGuardado: (g: Gasto) => void; onCorregido: () => void;
}) {
  const elegido = conceptos.find((c) => c.id === borrador.concepto);
  const [cat, setCat] = useState<Category>(elegido && elegido.ambito !== 'fijo' ? elegido.ambito : 'supervivencia');
  const [pagina, setPagina] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  // Mientras se escribe la descripción, la pantalla se compacta para que
  // todo quepa encima del teclado. Al cerrarlo (← del teléfono) vuelve entera.
  const [escribiendo, setEscribiendo] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const dejarDeEscribir = () => { setEscribiendo(false); campo.current?.blur(); };
  useEffect(() => {
    window.scrollTo(0, 0);
    if (!escribiendo) return;
    let minimo = window.innerHeight;
    const alCambiar = () => {
      const alto = window.innerHeight;
      minimo = Math.min(minimo, alto);
      if (alto - minimo > 80) dejarDeEscribir(); // el teclado se ha cerrado
    };
    window.addEventListener('resize', alCambiar);
    return () => window.removeEventListener('resize', alCambiar);
  }, [escribiendo]);

  const lista = conceptosDe(conceptos, cat, borrador.concepto);
  // Con más de 6 conceptos, 5 por página y «Más…» pasa a la siguiente.
  const pag = lista.length <= POR_PAGINA ? paginar(lista, POR_PAGINA, 0) : paginar(lista, POR_PAGINA - 1, pagina);
  const conMas = lista.length > POR_PAGINA;

  const guardar = async () => {
    if (!borrador.concepto) return;
    try {
      if (borrador.editId) {
        await repo.editarGasto(borrador.editId, { fecha: borrador.fecha, importe: borrador.cents, concepto_id: borrador.concepto, descripcion: borrador.desc });
        onCorregido();
      } else {
        onGuardado(await repo.apuntarGasto({ fecha: borrador.fecha, importe: borrador.cents, concepto_id: borrador.concepto, descripcion: borrador.desc }));
      }
    } catch (x) {
      setError((x as Error).message);
    }
  };
  const borrar = async () => {
    if (!borrador.editId) return;
    if (!confirmarBorrar) { setConfirmarBorrar(true); return; }
    try { await repo.borrarGasto(borrador.editId); onCorregido(); } catch (x) { setError((x as Error).message); }
  };

  return (
    <Caja etiqueta="Apuntar: concepto">
      <Cabecera titulo="Concepto" onVolver={escribiendo ? dejarDeEscribir : onVolver} dato={eur(borrador.cents)} fuerte />
      {escribiendo && <p class="t-elegido">{elegido ? `${(CATEGORIA as Record<string, string>)[elegido.ambito] ?? ''} · ${elegido.nombre}` : ''}</p>}
      {!escribiendo && <><div class="t-cats" role="group" aria-label="Categoría">
        {CATEGORIES.map((k) => (
          <button type="button" key={k} aria-pressed={cat === k} onClick={() => { setCat(k); setPagina(0); }}>
            <Icono n={k} tam={1.75} />{CATEGORIA[k]}
          </button>
        ))}
      </div>
      <div class="t-conceptos" role="group" aria-label={`Conceptos de ${CATEGORIA[cat]}`}>
        {pag.items.map((c) => (
          <button type="button" key={c.id} aria-pressed={borrador.concepto === c.id}
            onClick={() => { onCambiar({ ...borrador, concepto: c.id }); setError(null); }}>
            {borrador.concepto === c.id && <Icono n="ok" tam={1.25} grosor={3} />}{c.nombre}
          </button>
        ))}
        {conMas && <button type="button" onClick={() => setPagina(pag.pagina + 1)}>Más… ({pag.pagina + 1}/{pag.paginas})</button>}
      </div></>}
      <label class={`t-campo${escribiendo ? ' compacto' : ''}`}>Descripción (opcional)
        <input ref={campo} type="text" value={borrador.desc} maxLength={120} placeholder="Por ejemplo: mercado" enterKeyHint="done"
          onFocus={() => setEscribiendo(true)} onClick={() => setEscribiendo(true)}
          onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); dejarDeEscribir(); } }}
          onInput={(ev) => onCambiar({ ...borrador, desc: (ev.target as HTMLInputElement).value })} />
      </label>
      {error && <div class="t-aviso" role="alert" style={{ marginTop: '0.75rem' }}>{error}</div>}
      {escribiendo ? <div style={{ height: '0.875rem', flexShrink: 0 }} /> : <div class="crece" />}
      {borrador.editId ? (
        <div class="t-dos">
          <button type="button" class="t-btn sec" onClick={borrar}>{confirmarBorrar ? '¿Borrar? Toca' : 'Borrar'}</button>
          <button type="button" class="t-btn negro" disabled={!borrador.concepto} onClick={guardar}>Guardar</button>
        </div>
      ) : (
        <button type="button" class="t-btn negro" disabled={!borrador.concepto} onClick={guardar}>Guardar</button>
      )}
    </Caja>
  );
}

/* ——— 4 · Gasto apuntado ——— */

function Guardado({ gasto, concepto, quedan, onOtro, onDeshacer, onMonedero }: {
  gasto: Gasto; concepto: Concepto | undefined; quedan: Cents | null;
  onOtro: () => void; onDeshacer: () => void; onMonedero: () => void;
}) {
  return (
    <Caja etiqueta="Gasto apuntado">
      <div class="t-centro">
        <div class="t-ok"><Icono n="ok" tam={4} grosor={2.5} /></div>
        <div role="status" style={{ marginTop: '1.625rem', fontSize: '2rem', fontWeight: 700 }}>Gasto apuntado</div>
        <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.625rem', fontSize: '1.375rem' }}>
          <Icono n={gasto.categoria} />{concepto?.nombre ?? '—'} · {eur(gasto.importe)}
        </div>
        <div style={{ marginTop: '0.375rem', fontSize: '1.125rem' }}>{CATEGORIA[gasto.categoria]} · {diaCorto(gasto.fecha)} de {MESES[Number(gasto.fecha.slice(5, 7)) - 1]}</div>
        {quedan !== null && (
          <div style={{ marginTop: '2.5rem', width: '100%', padding: '1.125rem 0', borderTop: '1px solid #000', borderBottom: '1px solid #000' }}>
            <div>Quedan esta semana</div>
            <div class="serif t-media">{eur(quedan)}</div>
          </div>
        )}
      </div>
      <div class="t-pila">
        <button type="button" class="t-btn negro" onClick={onOtro}>Apuntar otro</button>
        <div class="t-dos">
          <button type="button" class="t-btn sec" onClick={onDeshacer}>Deshacer</button>
          <button type="button" class="t-btn sec" onClick={onMonedero}>Monedero</button>
        </div>
      </div>
    </Caja>
  );
}

/* ——— 5 · Gastos de hoy ——— */

const FILAS = 5;

function Hoy({ gastos, conceptos, dia, hoy, onDia, onVolver, onCorregir, onApuntar }: {
  gastos: Gasto[]; conceptos: Map<string, Concepto>; dia: LocalDate; hoy: LocalDate;
  onDia: (d: LocalDate) => void; onVolver: () => void; onCorregir: (g: Gasto) => void; onApuntar: () => void;
}) {
  const [pagina, setPagina] = useState(0);
  useEffect(() => setPagina(0), [dia]);
  const delDia = gastosDelDia(gastos, dia);
  const pag = paginar(delDia, FILAS, pagina);
  const total = delDia.reduce((a, g) => a + g.importe, 0);
  return (
    <Caja etiqueta="Gastos del día">
      <Cabecera titulo={dia === hoy ? 'Gastos de hoy' : 'Gastos del día'} onVolver={onVolver} />
      <div class="t-nav">
        <button type="button" class="t-flecha" aria-label="Día anterior" onClick={() => onDia(addDays(dia, -1))}><Icono n="volver" tam={1.5} grosor={2.5} /></button>
        <span>{fechaLarga(dia)}</span>
        <button type="button" class="t-flecha" aria-label="Día siguiente" disabled={dia >= hoy} onClick={() => onDia(addDays(dia, 1))}><Icono n="sig" tam={1.5} grosor={2.5} /></button>
      </div>
      <div class="t-lista" style={{ marginTop: '1rem' }}>
        {pag.items.map((g) => (
          <button type="button" class="t-fila" key={g.id} onClick={() => onCorregir(g)}
            aria-label={`${conceptos.get(g.concepto_id)?.nombre ?? ''}, ${eur(g.importe)}. Corregir o borrar`}>
            <Icono n={g.categoria} tam={1.75} />
            <span class="txt"><b>{conceptos.get(g.concepto_id)?.nombre ?? '—'}</b>{g.descripcion && <small>{g.descripcion}</small>}</span>
            <span class="imp">{eur(g.importe)}</span>
          </button>
        ))}
      </div>
      {delDia.length === 0 && <div style={{ paddingTop: '1rem' }}>Ningún gasto este día.</div>}
      {delDia.length > 0 && (
        <div style={{ paddingTop: '0.875rem', fontSize: '1.0625rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
          <span />
          {pag.paginas > 1 && <button type="button" class="t-btn peq" onClick={() => setPagina(pag.pagina + 1)}>Más ({pag.pagina + 1}/{pag.paginas})</button>}
        </div>
      )}
      <div class="crece" />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '1.125rem 0', borderTop: '2px solid #000' }}>
        <span style={{ fontSize: '1.375rem' }}>Total del día</span>
        <span class="serif" style={{ fontSize: '2.75rem' }}>{eur(total)}</span>
      </div>
      {dia === hoy && <button type="button" class="t-btn negro" onClick={onApuntar}>Apuntar gasto</button>}
    </Caja>
  );
}

/* ——— 6 · La semana ——— */

function Semana({ vista, hoy, onSemana, onVolver }: {
  vista: ReturnType<typeof vistaSemana>; hoy: LocalDate; onSemana: (f: LocalDate) => void; onVolver: () => void;
}) {
  const { week, monedero: m } = vista;
  const esta = hoy >= week.start && hoy <= week.end;
  const rango = `${Number(week.start.slice(8))} ${MESES[Number(week.start.slice(5, 7)) - 1].slice(0, 3)}–${Number(week.end.slice(8))} ${MESES[Number(week.end.slice(5, 7)) - 1].slice(0, 3)}`;
  return (
    <Caja etiqueta="La semana">
      <Cabecera titulo={`Semana ${week.index}`} onVolver={onVolver} dato={rango} />
      <div class="t-dos" style={{ paddingTop: '1.125rem', gap: '0.75rem' }}>
        <div><div style={{ fontSize: '1.0625rem' }}>Gastado</div><div style={{ fontSize: '1.875rem', fontWeight: 700 }}>{eur(m.gastado)}</div></div>
        <div>
          <div style={{ fontSize: '1.0625rem' }}>{m.inicio === null ? 'Monedero' : `Quedan de ${eur(m.inicio)}`}</div>
          <div class="serif" style={{ fontSize: '2.125rem' }}>{m.quedan === null ? 'Pendiente' : eur(m.quedan)}</div>
        </div>
      </div>
      <div class="t-lista" style={{ marginTop: '1rem' }}>
        {vista.porDia.map((d) => (
          <div class={`t-dia${d.fecha === hoy ? ' hoy' : ''}`} key={d.fecha}>
            <span>{capital(diaCorto(d.fecha).slice(0, 3))} {Number(d.fecha.slice(8))}{d.fecha === hoy ? ' · hoy' : ''}</span>
            <span>{d.fecha > hoy || d.total === 0 ? '—' : eur(d.total)}</span>
          </div>
        ))}
      </div>
      <div style={{ paddingTop: '1.25rem', fontSize: '1.125rem', fontWeight: 700 }}>Por categoría</div>
      <div class="t-catsum">
        {CATEGORIES.map((k) => (
          <div key={k}><Icono n={k} /><div style={{ minWidth: 0 }}><span>{CATEGORIA[k]}</span><b>{eur(vista.porCategoria[k])}</b></div></div>
        ))}
      </div>
      <div class="crece" />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
        <button type="button" class="t-btn peq" onClick={() => onSemana(addDays(week.start, -7))}>‹ Anterior</button>
        <button type="button" class="t-btn peq" disabled={esta} onClick={() => onSemana(addDays(week.start, 7))}>Siguiente ›</button>
      </div>
    </Caja>
  );
}

/* ——— 7 · Kakebo y cuenta ——— */

function hace(iso: string | null): string {
  if (!iso) return 'Aún sin sincronizar';
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  return min < 1 ? 'Sincronizado ahora' : min < 60 ? `Sincronizado hace ${min} min` : `Sincronizado a las ${new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
}

function Kakebo({ srv, quedan, onVolver, onCodigo, onBloquear }: {
  srv: ServicioNube; quedan: Cents | null; onVolver: () => void; onCodigo: () => void; onBloquear: () => void;
}) {
  const e = useNube(srv);
  const [salir, setSalir] = useState(false);
  return (
    <Caja etiqueta="Kakebo y cuenta">
      <Cabecera titulo="Kakebo" onVolver={onVolver} />
      <div style={{ paddingTop: '1.375rem' }}>¿En qué Kakebo apuntas?</div>
      <div style={{ paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.875rem', flexShrink: 0 }}>
        {e.kakebos.map((k) => {
          const abierto = k.id === e.kakebo;
          return (
            <button type="button" class="t-opcion" key={k.id} aria-current={abierto ? 'true' : 'false'}
              onClick={() => (abierto ? onVolver() : srv.cambiarKakebo(k.id))}>
              <span class="t-radio">{abierto && <i />}</span>
              <span class="txt">
                <b>{nombreVisible(k)}</b>
                <small>{k.compartido ? `Compartido: ${k.miembros.map((x) => x.nombre).join(' y ')}` : 'Solo tú'}</small>
              </span>
              {abierto && quedan !== null && (
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                  <small style={{ fontSize: '0.9375rem' }}>Quedan</small><b style={{ fontSize: '1.375rem' }}>{eur(quedan)}</b>
                </span>
              )}
            </button>
          );
        })}
      </div>
      {e.error && <div class="t-aviso" style={{ marginTop: '0.75rem' }}>{e.error}</div>}
      <div class="crece" />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', paddingTop: '1rem', borderTop: '1px solid #000', fontSize: '1.0625rem' }}>
        <span>{e.sincronizando ? 'Sincronizando…' : hace(e.ultima)}</span>
        <button type="button" class="t-btn peq" disabled={e.sincronizando} onClick={() => srv.sincronizar()}>Sincronizar</button>
      </div>
      <div class="t-dos" style={{ marginTop: '0.875rem' }}>
        {bloqueo.activo()
          ? <button type="button" class="t-btn sec" onClick={onBloquear}>Bloquear</button>
          : <button type="button" class="t-btn sec" onClick={onCodigo}>Poner código</button>}
        <button type="button" class="t-btn sec" onClick={async () => { if (!salir) { setSalir(true); return; } await srv.salir(); }}>
          {salir ? '¿Salir? Toca' : 'Cerrar sesión'}
        </button>
      </div>
    </Caja>
  );
}

/* ——— Código de bloqueo ——— */

const TECLAS_CODIGO = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

function TecladoCodigo({ valor, onValor }: { valor: string; onValor: (v: string) => void }) {
  return (
    <div class="t-teclado">
      {TECLAS_CODIGO.map((k, i) => k === '' ? <span key={i} /> : (
        <button type="button" key={k} aria-label={k === '⌫' ? 'Borrar' : k}
          onClick={() => onValor(k === '⌫' ? valor.slice(0, -1) : valor.length < 8 ? valor + k : valor)}>
          {k === '⌫' ? <Icono n="borrar" tam={2.125} /> : k}
        </button>
      ))}
    </div>
  );
}

function Puntos({ n }: { n: number }) {
  return (
    <div class="t-puntos" aria-label={`${n} cifras`}>
      {Array.from({ length: Math.max(4, n) }, (_, i) => <i key={i} class={i < n ? 'lleno' : ''} />)}
    </div>
  );
}

function PonerCodigo({ onListo }: { onListo: () => void }) {
  const [primero, setPrimero] = useState<string | null>(null);
  const [valor, setValor] = useState('');
  const [error, setError] = useState<string | null>(null);
  const seguir = async () => {
    if (!codigoValido(valor)) { setError('De 4 a 8 cifras.'); return; }
    if (primero === null) { setPrimero(valor); setValor(''); setError(null); return; }
    if (primero !== valor) { setPrimero(null); setValor(''); setError('No coinciden. Vuelve a empezar.'); return; }
    await bloqueo.poner(valor);
    onListo();
  };
  return (
    <Caja etiqueta="Código de bloqueo">
      <Cabecera titulo="Código" onVolver={onListo} />
      <div style={{ paddingTop: '1.375rem' }}>{primero === null ? 'Elige un código de 4 a 8 cifras' : 'Escríbelo otra vez'}</div>
      <Puntos n={valor.length} />
      {error && <div class="t-aviso" role="alert">{error}</div>}
      <div class="crece" />
      <TecladoCodigo valor={valor} onValor={setValor} />
      <button type="button" class="t-btn negro" style={{ marginTop: '1rem' }} disabled={valor.length < 4} onClick={seguir}>
        {primero === null ? 'Siguiente' : 'Guardar código'}
      </button>
    </Caja>
  );
}

function Bloqueo({ srv, onAbrir }: { srv: ServicioNube; onAbrir: () => void }) {
  const [valor, setValor] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [conClave, setConClave] = useState(false);
  const [clave, setClave] = useState('');
  const abrir = async () => {
    if (await bloqueo.comprobar(valor)) onAbrir();
    else { setValor(''); setError('Código incorrecto.'); }
  };
  if (conClave) {
    return (
      <Caja etiqueta="Abrir con la contraseña">
        <Cabecera titulo="Contraseña" onVolver={() => setConClave(false)} />
        <label class="t-campo">Contraseña de tu cuenta
          <input type="password" autoComplete="current-password" value={clave} onInput={(ev) => setClave((ev.target as HTMLInputElement).value)} />
        </label>
        {error && <div class="t-aviso" role="alert" style={{ marginTop: '0.75rem' }}>{error}</div>}
        <div class="crece" />
        <button type="button" class="t-btn negro" disabled={!clave} onClick={async () => {
          if (await srv.comprobarClave(clave)) { bloqueo.quitar(); onAbrir(); } else setError('Contraseña incorrecta.');
        }}>Abrir</button>
      </Caja>
    );
  }
  return (
    <Caja etiqueta="五Duros bloqueada">
      <div class="t-cab"><div class="t-logo">五Duros</div><span class="dato">Bloqueada</span></div>
      <div style={{ paddingTop: '1.375rem' }}>Escribe tu código</div>
      <Puntos n={valor.length} />
      {error && <div class="t-aviso" role="alert">{error}</div>}
      <div class="crece" />
      <TecladoCodigo valor={valor} onValor={(v) => { setError(null); setValor(v); }} />
      <div class="t-dos" style={{ marginTop: '1rem' }}>
        <button type="button" class="t-btn sec" style={{ fontSize: '1.125rem' }} onClick={() => setConClave(true)}>Olvidé el código</button>
        <button type="button" class="t-btn negro" disabled={valor.length < 4} onClick={abrir}>Abrir</button>
      </div>
    </Caja>
  );
}

/* ——— Entrar en la cuenta ——— */

function Entrar({ srv }: { srv: ServicioNube }) {
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);
  const entrar = async () => {
    setEntrando(true);
    setError(null);
    try { await srv.entrar(correo, clave); } catch (x) { setError((x as Error).message); } finally { setEntrando(false); }
  };
  return (
    <Caja etiqueta="Entrar">
      <div class="t-cab"><div class="t-logo">五Duros</div></div>
      <div style={{ paddingTop: '1.375rem', fontSize: '1.375rem', fontWeight: 700 }}>Entra con tu cuenta</div>
      <label class="t-campo">Correo
        <input type="email" autoComplete="username" inputMode="email" value={correo} onInput={(ev) => setCorreo((ev.target as HTMLInputElement).value)} />
      </label>
      <label class="t-campo">Contraseña
        <input type="password" autoComplete="current-password" value={clave} onInput={(ev) => setClave((ev.target as HTMLInputElement).value)}
          onKeyDown={(ev) => ev.key === 'Enter' && correo && clave && entrar()} />
      </label>
      {error && <div class="t-aviso" role="alert" style={{ marginTop: '0.875rem' }}>{error}</div>}
      <div class="crece" />
      <button type="button" class="t-btn negro" disabled={!correo || !clave || entrando} onClick={entrar}>{entrando ? 'Entrando…' : 'Entrar'}</button>
    </Caja>
  );
}

function PreguntaArranque({ srv }: { srv: ServicioNube }) {
  return (
    <Caja etiqueta="Este teléfono ya tiene datos">
      <div class="t-cab"><div class="t-logo">五Duros</div></div>
      <div style={{ paddingTop: '1.375rem', fontSize: '1.375rem', fontWeight: 700 }}>Este teléfono ya tiene datos</div>
      <div style={{ paddingTop: '0.75rem', fontSize: '1.125rem', lineHeight: 1.4 }}>
        Lo normal es quedarse con los de la nube, que son los mismos que ves en el iPhone y el iPad.
      </div>
      <div class="crece" />
      <div class="t-pila">
        <button type="button" class="t-btn negro" onClick={() => srv.vincular('bajar')}>Usar los de la nube</button>
        <button type="button" class="t-btn sec" onClick={() => srv.vincular('subir')}>Juntar los dos</button>
        <button type="button" class="t-btn sec" onClick={() => srv.salir()}>Salir</button>
      </div>
    </Caja>
  );
}
