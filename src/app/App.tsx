/**
 * 五Duros: estructura por tareas (D1). iPhone: barra inferior y se abre en
 * Apuntar. iPad y ordenador: barra lateral, se abre en Ver y Apuntar sale como
 * ventana emergente (D2, D8).
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { firstUsableMonth, formatDate, todayInMadrid, type LocalDate } from '../core/calendar';
import type { Gasto } from '../data/db';
import { Repo, useLive } from '../data/repo';
import { presupuestoDe, salidasHucha } from '../data/cuentas';
import { mesId } from '../data/db';
import { monthOfDate } from '../core/calendar';
import type { PresuFn } from './vista';
import { Apuntar } from './Apuntar';
import { Ajustes } from './Ajustes';
import { EditarGasto } from './EditarGasto';
import { Logo, Ventana } from './piezas';
import { rangoCorto } from './textos';
import { Ver } from './Ver';
import { Informes } from './Informes';
import { ponerIdioma, ponerNombresPropios } from './idioma';
import { PantallaBloqueo, useBloqueada } from './Bloqueo';
import { NuevaClave, PreguntaArranque } from './Cuenta';
import { SelectorKakebo } from './Kakebos';
import { servicioNube, useNube } from './servicio';
import { toExpenses, vistaSemana } from './vista';
import { weekOfDate } from '../core/calendar';

type Tab = 'apuntar' | 'ver' | 'informes' | 'ajustes';
const TABS: [Tab, string][] = [['apuntar', 'Apuntar'], ['ver', 'Ver'], ['informes', 'Informes'], ['ajustes', 'Ajustes']];

function useAncha(): boolean {
  const q = '(min-width: 760px)';
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setM(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  return m;
}

/** Fecha de hoy en Madrid, actualizada al pasar la medianoche (RP4). */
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

export function App({ repo }: { repo: Repo }) {
  const ancha = useAncha();
  const hoy = useHoy();
  const [tab, setTab] = useState<Tab>(ancha ? 'ver' : 'apuntar');
  const [modal, setModal] = useState(false);
  const [editando, setEditando] = useState<Gasto | null>(null);

  const srv = servicioNube(repo.db);
  const nube = useNube(srv);
  const [bloqueada, abrir] = useBloqueada();
  const [nuevaVersion, setNuevaVersion] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    const f = (e: Event) => setNuevaVersion((e as CustomEvent<ServiceWorker>).detail);
    window.addEventListener('nueva-version', f);
    return () => window.removeEventListener('nueva-version', f);
  }, []);

  const conceptos = useLive(() => repo.conceptos());
  const gastos = useLive(() => repo.gastos());
  const ajustes = useLive(() => repo.ajustes());
  const datos = useLive(() => repo.datos());

  useEffect(() => {
    const ap = ajustes?.apariencia ?? 'auto';
    if (ap === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = ap;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    // Color de la barra de arriba; se actualiza también si el dispositivo
    // cambia de claro a oscuro (o al revés) con la app abierta.
    const pintar = () => {
      const dark = ap === 'oscuro' || (ap === 'auto' && mq.matches);
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#1E1C1A' : '#F3EDE0');
    };
    pintar();
    mq.addEventListener('change', pintar);
    return () => mq.removeEventListener('change', pintar);
  }, [ajustes?.apariencia]);

  useEffect(() => { if (ajustes) ponerIdioma(ajustes.idioma); }, [ajustes?.idioma]);
  useEffect(() => { if (conceptos) ponerNombresPropios(conceptos); }, [conceptos]);

  // Atajo de teclado en ordenador: «n» abre Apuntar.
  useEffect(() => {
    if (!ancha) return;
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === 'n' && !e.metaKey && !e.ctrlKey && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) { e.preventDefault(); setModal(true); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [ancha]);

  const mapa = useMemo(() => new Map((conceptos ?? []).map((c) => [c.id, c])), [conceptos]);
  const expenses = useMemo(() => toExpenses(gastos ?? [], mapa), [gastos, mapa]);

  if (!conceptos || !gastos || !ajustes || !datos) {
    return <div class="shell" style={{ alignItems: 'center', justifyContent: 'center' }}><Logo size={36} /></div>;
  }

  const presupuesto: PresuFn = (f) => {
    const m = monthOfDate(f);
    const id = mesId(m.year, m.month);
    const b = presupuestoDe(datos, id);
    return b ? { base: b.available - b.fromPiggy, salidas: salidasHucha(datos, id) } : null;
  };
  const monedero = (f: LocalDate) => vistaSemana(expenses, f, presupuesto).monedero;
  const inicio = firstUsableMonth(hoy).start;
  const puedeApuntar = (f: LocalDate) =>
    !ajustes.modoPrueba && f < inicio ? `Tu primer mes empieza el lunes ${formatDate(inicio)}. Hasta entonces solo se prepara la app.` : null;

  const apuntar = (
    <Apuntar repo={repo} conceptos={conceptos} hoy={hoy} monedero={monedero} redondeo={ajustes.redondeo}
      teclado={!ancha} puedeApuntar={puedeApuntar} />
  );
  const ver = (
    <Ver gastos={gastos} expenses={expenses} conceptos={mapa} hoy={hoy} presupuesto={presupuesto}
      redondeo={ajustes.redondeo} ancha={ancha} onEditar={setEditando}
      repo={repo} datos={datos} modoPrueba={ajustes.modoPrueba} conceptosLista={conceptos} />
  );
  const cuerpo =
    tab === 'apuntar' && !ancha ? apuntar
      : tab === 'ver' || tab === 'apuntar' ? ver
        : tab === 'ajustes' ? <Ajustes repo={repo} ajustes={ajustes} conceptos={conceptos} srv={srv} />
          : <Informes repo={repo} datos={datos} conceptos={conceptos} gastos={gastos} hoy={hoy} redondeo={ajustes.redondeo} ancha={ancha} />;

  if (bloqueada) return <PantallaBloqueo onAbrir={abrir} conClave={nube.sesion ? (c) => srv.comprobarClave(c) : null} />;

  const editor = (
    <>
      {editando && <EditarGasto repo={repo} gasto={editando} conceptos={conceptos} hoy={hoy} onCerrar={() => setEditando(null)} />}
      {nube.arranque === 'preguntar' && <PreguntaArranque srv={srv} />}
      {nube.recuperando && <NuevaClave srv={srv} />}
      {nuevaVersion && (
        <div class="toast" role="status">
          <span>Hay una versión nueva de 五Duros</span>
          <button type="button" class="chip-btn" onClick={() => nuevaVersion.postMessage('actualizar')}>Actualizar</button>
        </div>
      )}
    </>
  );

  if (ancha) {
    return (
      <div class="ancha">
        <aside aria-label="Secciones">
          <Logo size={30} />
          <SelectorKakebo srv={srv} />
          <button type="button" class="btn" style={{ marginBottom: '14px' }} onClick={() => setModal(true)} title="Atajo: tecla N">+ Apuntar</button>
          {TABS.filter(([k]) => k !== 'apuntar').map(([k, n]) => (
            <button type="button" key={k} class="nav" aria-current={tab === k || (k === 'ver' && tab === 'apuntar') ? 'page' : undefined} onClick={() => setTab(k)}>{n}</button>
          ))}
        </aside>
        <main>{cuerpo}</main>
        {modal && <Ventana titulo="Apuntar gasto" onCerrar={() => setModal(false)}>{apuntar}</Ventana>}
        {editor}
      </div>
    );
  }

  const { week } = weekOfDate(hoy);
  return (
    <div class="shell">
      <header class="top">
        <Logo />
        <SelectorKakebo srv={srv} />
        <small>Semana {week.index} · {rangoCorto(week.start, week.end)}</small>
      </header>
      <main class={tab === 'apuntar' ? 'contenido fijo' : 'contenido'}>
        {tab === 'apuntar' && <h1 class="oculto-visual">Apuntar</h1>}
        {cuerpo}
      </main>
      <nav class="abajo" aria-label="Secciones">
        {TABS.map(([k, n]) => (
          <button type="button" key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}>{n}</button>
        ))}
      </nav>
      {editor}
    </div>
  );
}
