/** Ajustes básicos (F10.1, F10.3, F10.5) y herramientas de prueba de la iteración 2. */
import { useState } from 'preact/hooks';
import { formatEuros, parseEuros } from '../core/money';
import type { Ajustes as TAjustes, ConceptScope, Concepto } from '../data/db';
import type { Repo } from '../data/repo';
import { AMBITO } from './textos';
import { Ventana } from './piezas';

export function Ajustes({ repo, ajustes, conceptos }: { repo: Repo; ajustes: TAjustes; conceptos: Concepto[] }) {
  const [verConceptos, setVerConceptos] = useState(false);
  const [presu, setPresu] = useState(ajustes.presupuestoPrueba === null ? '' : formatEuros(ajustes.presupuestoPrueba).replace(' €', ''));
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const guardarPresu = async () => {
    try {
      const v = presu.trim() ? parseEuros(presu) : null;
      await repo.cambiarAjustes({ presupuestoPrueba: v });
      setMsg(v === null ? 'Presupuesto de prueba quitado.' : `Presupuesto de prueba: ${formatEuros(v)}.`);
    } catch {
      setMsg('Importe no válido.');
    }
  };

  return (
    <div class="col">
      <h1 class="titulo">Ajustes</h1>

      <div class="tarjeta" style={{ padding: '0 14px' }}>
        <div class="lista">
          <button type="button" class="item" onClick={() => setVerConceptos(true)}><span>Conceptos</span><span>›</span></button>
          <div class="item">
            <span>Idioma</span>
            <span class="muted">Castellano (catalán en la iteración 5)</span>
          </div>
          <div class="item">
            <label for="apariencia">Apariencia</label>
            <select id="apariencia" class="campo" style={{ width: 'auto', padding: '6px 10px' }} value={ajustes.apariencia}
              onChange={(e) => repo.cambiarAjustes({ apariencia: (e.target as HTMLSelectElement).value as TAjustes['apariencia'] })}>
              <option value="auto">Como el dispositivo</option>
              <option value="claro">Claro</option>
              <option value="oscuro">Oscuro</option>
            </select>
          </div>
          <label class="item">
            <span>Totales redondeados <small class="muted" style={{ display: 'block' }}>Solo cambia cómo se ven; las cuentas siguen en céntimos</small></span>
            <input type="checkbox" checked={ajustes.redondeo} style={{ width: '22px', height: '22px' }}
              onChange={(e) => repo.cambiarAjustes({ redondeo: (e.target as HTMLInputElement).checked })} />
          </label>
        </div>
      </div>

      <h2 class="titulo" style={{ fontSize: '16px' }}>Solo para probar esta versión</h2>
      <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div class="muted" style={{ fontSize: '13px' }}>
          Preparar el mes llega en la iteración 3. Mientras, puedes poner un presupuesto ④ provisional para ver cómo baja el monedero.
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <input class="campo" inputMode="decimal" placeholder="④ por ejemplo 880" value={presu} aria-label="Presupuesto de prueba en euros"
            onInput={(e) => setPresu((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && guardarPresu()} />
          <button type="button" class="btn sec" onClick={guardarPresu}>Aplicar</button>
        </div>
        <label class="item" style={{ padding: '4px 0' }}>
          <span>Permitir apuntar antes del primer lunes <small class="muted" style={{ display: 'block' }}>La regla real empieza el 4 de enero de 2027</small></span>
          <input type="checkbox" checked={ajustes.modoPrueba} style={{ width: '22px', height: '22px' }}
            onChange={(e) => repo.cambiarAjustes({ modoPrueba: (e.target as HTMLInputElement).checked })} />
        </label>
        {confirmarBorrado ? (
          <div class="aviso" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span>¿Borrar todos los gastos y conceptos de este dispositivo?</span>
            <span style={{ display: 'flex', gap: '8px' }}>
              <button type="button" class="chip-btn" onClick={() => setConfirmarBorrado(false)}>No</button>
              <button type="button" class="btn peligro" style={{ minHeight: '36px' }}
                onClick={async () => { await repo.borrarTodo(); setConfirmarBorrado(false); setPresu(''); setMsg('Datos de prueba borrados.'); }}>Sí, borrar</button>
            </span>
          </div>
        ) : (
          <button type="button" class="btn peligro" onClick={() => setConfirmarBorrado(true)}>Borrar datos de prueba</button>
        )}
        {msg && <div role="status" class="muted">{msg}</div>}
        <a href="./pruebas.html" class="muted" style={{ fontSize: '13px' }}>Ver la página de comprobaciones de cálculo</a>
      </div>

      <div class="muted" style={{ fontSize: '12px' }}>
        Los datos se guardan solo en este dispositivo. La cuenta, la sincronización, el bloqueo y las copias llegan en la iteración 4.
      </div>

      {verConceptos && <Conceptos repo={repo} conceptos={conceptos} onCerrar={() => setVerConceptos(false)} />}
    </div>
  );
}

const AMBITOS: ConceptScope[] = ['supervivencia', 'ocio', 'cultura', 'extras', 'fijo'];

function Conceptos({ repo, conceptos, onCerrar }: { repo: Repo; conceptos: Concepto[]; onCerrar: () => void }) {
  const [ambito, setAmbito] = useState<ConceptScope>('supervivencia');
  const [nuevo, setNuevo] = useState('');
  const [editando, setEditando] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [error, setError] = useState<string | null>(null);
  const lista = conceptos.filter((c) => c.ambito === ambito);
  const intenta = async (f: () => Promise<unknown>) => {
    try { await f(); setError(null); } catch (e) { setError((e as Error).message); }
  };
  return (
    <Ventana titulo="Conceptos" onCerrar={onCerrar}>
      <select class="campo" value={ambito} aria-label="Categoría" onChange={(e) => setAmbito((e.target as HTMLSelectElement).value as ConceptScope)}>
        {AMBITOS.map((a) => <option key={a} value={a}>{AMBITO[a]}</option>)}
      </select>
      <div class="muted" style={{ fontSize: '12px' }}>Las cuatro categorías son fijas. Un concepto oculto no se ofrece al apuntar, pero sus gastos se conservan.</div>
      <div class="lista">
        {lista.map((c, i) => (
          <div key={c.id} class="item" style={{ gap: '6px' }}>
            {editando === c.id ? (
              <input class="campo" value={nombre} autoFocus aria-label="Nuevo nombre"
                onInput={(e) => setNombre((e.target as HTMLInputElement).value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') intenta(async () => { await repo.renombrarConcepto(c.id, nombre); setEditando(null); });
                  if (e.key === 'Escape') setEditando(null);
                }} />
            ) : (
              <span style={{ opacity: c.oculto ? 0.5 : 1 }}>{c.nombre}{c.oculto ? ' (oculto)' : ''}</span>
            )}
            <span style={{ display: 'flex', gap: '4px', flex: 'none' }}>
              {editando === c.id ? (
                <button type="button" class="chip-btn" onClick={() => intenta(async () => { await repo.renombrarConcepto(c.id, nombre); setEditando(null); })}>OK</button>
              ) : (
                <button type="button" class="chip-btn" onClick={() => { setEditando(c.id); setNombre(c.nombre); }}>Renombrar</button>
              )}
              <button type="button" class="chip-btn" onClick={() => repo.ocultarConcepto(c.id, !c.oculto)}>{c.oculto ? 'Mostrar' : 'Ocultar'}</button>
              <button type="button" class="chip-btn" aria-label={`Subir ${c.nombre}`} disabled={i === 0} onClick={() => repo.moverConcepto(c.id, -1)}>↑</button>
              <button type="button" class="chip-btn" aria-label={`Bajar ${c.nombre}`} disabled={i === lista.length - 1} onClick={() => repo.moverConcepto(c.id, 1)}>↓</button>
            </span>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '8px' }}>
        <input class="campo" placeholder="Concepto nuevo" value={nuevo} maxLength={40}
          onInput={(e) => setNuevo((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => e.key === 'Enter' && intenta(async () => { await repo.crearConcepto(nuevo, ambito); setNuevo(''); })} />
        <button type="button" class="btn sec" disabled={!nuevo.trim()} onClick={() => intenta(async () => { await repo.crearConcepto(nuevo, ambito); setNuevo(''); })}>Añadir</button>
      </div>
      {error && <div class="aviso" role="alert">{error}</div>}
    </Ventana>
  );
}
