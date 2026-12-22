/** Ajustes básicos (F10.1, F10.3, F10.5) y herramientas de prueba. */
import { useState } from 'preact/hooks';
import type { Ajustes as TAjustes, ConceptScope, Concepto } from '../data/db';
import type { Repo } from '../data/repo';
import { AMBITO } from './textos';
import { Ventana } from './piezas';
import { nombreCatalan } from './idioma';
import { SeccionAvisos } from './Avisos';
import { SeccionBloqueo, SeccionCopia, SeccionCuenta } from './Cuenta';
import { useNube, type ServicioNube } from './servicio';

export function Ajustes({ repo, ajustes, conceptos, srv }: { repo: Repo; ajustes: TAjustes; conceptos: Concepto[]; srv: ServicioNube }) {
  const nube = useNube(srv);
  const [verConceptos, setVerConceptos] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <div class="col">
      <h1 class="titulo">Ajustes</h1>

      <div class="tarjeta" style={{ padding: '0 14px' }}>
        <div class="lista">
          <button type="button" class="item" onClick={() => setVerConceptos(true)}><span>Conceptos</span><span>›</span></button>
          <div class="item">
            <label for="idioma">Idioma</label>
            <select id="idioma" class="campo" style={{ width: 'auto', padding: '6px 10px' }} value={ajustes.idioma}
              onChange={(e) => repo.cambiarAjustes({ idioma: (e.target as HTMLSelectElement).value as TAjustes['idioma'] })}>
              <option value="es">Castellano</option>
              <option value="ca">Catalán</option>
            </select>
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

      <SeccionCuenta srv={srv} />
      <SeccionAvisos srv={srv} />
      <SeccionBloqueo />
      <SeccionCopia repo={repo} />

      <h2 class="titulo" style={{ fontSize: '16px' }}>Solo para probar esta versión</h2>
      <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <label class="item" style={{ padding: '4px 0' }}>
          <span>Modo prueba <small class="muted" style={{ display: 'block' }}>Deja apuntar antes del 4 de enero de 2027 y cerrar un mes antes de que termine</small></span>
          <input type="checkbox" checked={ajustes.modoPrueba} style={{ width: '22px', height: '22px' }}
            onChange={(e) => repo.cambiarAjustes({ modoPrueba: (e.target as HTMLInputElement).checked })} />
        </label>
        {nube.sesion ? (
          <div class="muted" style={{ fontSize: '12px' }}>Para borrar los datos de prueba, cierra antes la sesión: si no, volverían desde la nube.</div>
        ) : confirmarBorrado ? (
          <div class="aviso" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span>¿Borrar todos los datos de este dispositivo (meses, gastos, conceptos, hucha)?</span>
            <span style={{ display: 'flex', gap: '8px' }}>
              <button type="button" class="chip-btn" onClick={() => setConfirmarBorrado(false)}>No</button>
              <button type="button" class="btn peligro" style={{ minHeight: '36px' }}
                onClick={async () => { await repo.borrarTodo(); setConfirmarBorrado(false); setMsg('Datos de prueba borrados.'); }}>Sí, borrar</button>
            </span>
          </div>
        ) : (
          <button type="button" class="btn peligro" onClick={() => setConfirmarBorrado(true)}>Borrar datos de prueba</button>
        )}
        {msg && <div role="status" class="muted">{msg}</div>}
        <a href="./pruebas.html" class="muted" style={{ fontSize: '13px' }}>Ver la página de comprobaciones de cálculo</a>
      </div>

      <div class="muted" style={{ fontSize: '12px' }}>
        {nube.sesion ? 'Tus datos se guardan en este dispositivo y en la nube (UE).' : 'Sin cuenta, los datos se guardan solo en este dispositivo.'}
      </div>

      {verConceptos && <Conceptos repo={repo} conceptos={conceptos} onCerrar={() => setVerConceptos(false)} />}
    </div>
  );
}

const AMBITOS: ConceptScope[] = ['supervivencia', 'ocio', 'cultura', 'extras', 'fijo'];

function Conceptos({ repo, conceptos, onCerrar }: { repo: Repo; conceptos: Concepto[]; onCerrar: () => void }) {
  const [ambito, setAmbito] = useState<ConceptScope>('supervivencia');
  const [nuevo, setNuevo] = useState('');
  const [nuevoCa, setNuevoCa] = useState('');
  const [editando, setEditando] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [nombreCa, setNombreCa] = useState('');
  const crear = () => intenta(async () => { await repo.crearConcepto(nuevo, ambito, nuevoCa); setNuevo(''); setNuevoCa(''); });
  const renombrar = (id: string) => intenta(async () => { await repo.renombrarConcepto(id, nombre, nombreCa); setEditando(null); });
  const empezarEdicion = (c: Concepto) => {
    const ca = nombreCatalan(c);
    setEditando(c.id); setNombre(c.nombre); setNombreCa(ca !== c.nombre ? ca : '');
  };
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
          <div key={c.id} class="item" style={{ gap: '6px', flexWrap: 'wrap' }}>
            {editando === c.id ? (
              <span style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 100%', minWidth: 0 }}>
                <input class="campo" value={nombre} autoFocus aria-label="Nombre en castellano" placeholder="Nombre en castellano" maxLength={40}
                  onInput={(e) => setNombre((e.target as HTMLInputElement).value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') renombrar(c.id); if (e.key === 'Escape') setEditando(null); }} />
                <input class="campo" value={nombreCa} aria-label="Nombre en catalán" placeholder="Nombre en catalán" maxLength={40} lang="ca"
                  onInput={(e) => setNombreCa((e.target as HTMLInputElement).value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') renombrar(c.id); if (e.key === 'Escape') setEditando(null); }} />
              </span>
            ) : (
              <span style={{ opacity: c.oculto ? 0.5 : 1, flex: '1 1 8em', minWidth: 0 }}>{c.nombre}{c.oculto ? ' (oculto)' : ''}</span>
            )}
            <span style={{ display: 'flex', gap: '4px', flex: 'none', marginLeft: 'auto' }}>
              {editando === c.id ? (
                <button type="button" class="chip-btn" onClick={() => renombrar(c.id)}>OK</button>
              ) : (
                <button type="button" class="chip-btn" onClick={() => empezarEdicion(c)}>Renombrar</button>
              )}
              <button type="button" class="chip-btn" onClick={() => repo.ocultarConcepto(c.id, !c.oculto)}>{c.oculto ? 'Mostrar' : 'Ocultar'}</button>
              <button type="button" class="chip-btn" aria-label={`Subir ${c.nombre}`} disabled={i === 0} onClick={() => repo.moverConcepto(c.id, -1)}>↑</button>
              <button type="button" class="chip-btn" aria-label={`Bajar ${c.nombre}`} disabled={i === lista.length - 1} onClick={() => repo.moverConcepto(c.id, 1)}>↓</button>
            </span>
          </div>
        ))}
      </div>
      <div class="muted" style={{ fontSize: '13px' }}>Concepto nuevo</div>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
        <span style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
          <input class="campo" aria-label="Nombre en castellano" placeholder="Nombre en castellano" value={nuevo} maxLength={40}
            onInput={(e) => setNuevo((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => e.key === 'Enter' && crear()} />
          <input class="campo" aria-label="Nombre en catalán" placeholder="Nombre en catalán" value={nuevoCa} maxLength={40} lang="ca"
            onInput={(e) => setNuevoCa((e.target as HTMLInputElement).value)}
            onKeyDown={(e) => e.key === 'Enter' && crear()} />
        </span>
        <button type="button" class="btn sec" disabled={!nuevo.trim() && !nuevoCa.trim()} onClick={crear}>Añadir</button>
      </div>
      <div class="muted" style={{ fontSize: '12px' }}>Basta con uno. Si escribes los dos, cada idioma muestra el suyo.</div>
      {error && <div class="aviso" role="alert">{error}</div>}
    </Ventana>
  );
}
