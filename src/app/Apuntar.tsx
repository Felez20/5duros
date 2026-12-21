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

export function Apuntar({
  repo,
  conceptos,
  hoy,
  monedero,
  redondeo,
  teclado,
  puedeApuntar,
}: {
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
      <div class="seg" role="group" aria-label="Qué apuntar">
        <button type="button" aria-pressed="true">Gasto</button>
        <button type="button" disabled title="Llega en la iteración 3">Crédito</button>
        <button type="button" disabled title="Llega en la iteración 3">Ingreso</button>
      </div>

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
          <input class="campo" style={{ marginTop: '8px' }} placeholder="Descripción (opcional)" value={desc} maxLength={120} autoFocus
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
  const [ambito, setAmbito] = useState<keyof typeof CATEGORIA>('supervivencia');
  const [error, setError] = useState<string | null>(null);
  const ocultos = conceptos.filter((c) => c.oculto && c.ambito !== 'fijo');
  const crear = async () => {
    try {
      const c = await repo.crearConcepto(nombre, ambito);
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
      <input class="campo" placeholder="Nombre" value={nombre} maxLength={40} onInput={(e) => setNombre((e.target as HTMLInputElement).value)} />
      <div class="seg" role="group" aria-label="Categoría">
        {(Object.keys(CATEGORIA) as (keyof typeof CATEGORIA)[]).map((k) => (
          <button type="button" key={k} aria-pressed={ambito === k} onClick={() => setAmbito(k)} style={{ fontSize: '12px', padding: '8px 4px' }}>{CATEGORIA[k]}</button>
        ))}
      </div>
      {error && <div class="aviso" role="alert">{error}</div>}
      <button type="button" class="btn" disabled={!nombre.trim()} onClick={crear}>Crear y elegir</button>
    </Ventana>
  );
}
