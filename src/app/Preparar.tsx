/**
 * Preparar el mes (CU2): ingresos, gastos fijos, opción A, B o C, objetivos y
 * promesas, confirmar. Cada cambio se guarda al momento: se puede dejar a
 * medias y retomar.
 */
import { useState } from 'preact/hooks';
import { kakeboMonth } from '../core/calendar';
import { formatEuros, parseEuros, type Cents } from '../core/money';
import { plannedSavingFromWeekly } from '../core/month';
import { budgetDeBorrador, fijosDe, ingresosNormales, type Datos } from '../data/cuentas';
import { useLive, type Repo } from '../data/repo';
import type { Concepto, EstimarFijo, FrecuenciaFijo, GastoFijo, Mes } from '../data/db';
import { MESES } from './textos';
import { Euros, Ventana } from './piezas';

const PASOS = ['Ingresos', 'Gastos fijos', 'Opción de ahorro', 'Objetivos', 'Confirmar'];

function leer(t: string): Cents {
  try { return t.trim() ? parseEuros(t) : 0; } catch { return 0; }
}

export function Preparar({ repo, mes, datos, conceptos, redondeo, onCerrar }: {
  repo: Repo; mes: Mes; datos: Datos; conceptos: Concepto[]; hoy: string; redondeo: boolean; onCerrar: () => void;
}) {
  const [paso, setPaso] = useState(Math.min(mes.paso ?? 0, 4));
  const [error, setError] = useState<string | null>(null);
  const ir = (n: number) => { setPaso(n); setError(null); repo.pasoMes(mes.id, n); };
  const intenta = async (f: () => Promise<unknown>) => {
    try { await f(); setError(null); return true; } catch (e) { setError((e as Error).message); return false; }
  };
  const km = kakeboMonth(mes.year, mes.month);
  const ingresos = ingresosNormales(datos, mes.id);
  const fijos = fijosDe(datos, mes.id);
  const income = ingresos.reduce((a, i) => a + i.importe, 0);
  const fixed = fijos.reduce((a, f) => a + f.importe, 0);

  return (
    <Ventana titulo={`Preparar ${MESES[mes.month - 1]}`} onCerrar={onCerrar}>
      <div class="seg" role="tablist" aria-label="Pasos">
        {PASOS.map((n, i) => (
          <button type="button" key={n} aria-pressed={paso === i} onClick={() => ir(i)} style={{ fontSize: '11px', padding: '6px 2px' }}>
            {i + 1}<span class="oculto-visual"> {n}</span>
          </button>
        ))}
      </div>
      <h3 class="serif" style={{ margin: '4px 0 0' }}>{paso + 1}. {PASOS[paso]}</h3>

      {paso === 0 && <Ingresos repo={repo} mes={mes} ingresos={ingresos} redondeo={redondeo} intenta={intenta} />}
      {paso === 1 && <Fijos repo={repo} mes={mes} fijos={fijos} conceptos={conceptos} redondeo={redondeo} intenta={intenta} />}
      {paso === 2 && <Opcion repo={repo} mes={mes} income={income} fixed={fixed} semanas={km.weeks.length} intenta={intenta} />}
      {paso === 3 && <Objetivos repo={repo} mes={mes} intenta={intenta} />}
      {paso === 4 && <Confirmar repo={repo} mes={mes} datos={datos} redondeo={redondeo} intenta={intenta} onHecho={onCerrar} />}

      {error && <div class="aviso" role="alert">{error}</div>}
      <div class="fila">
        <button type="button" class="btn sec" disabled={paso === 0} onClick={() => ir(paso - 1)}>Atrás</button>
        {paso < 4 && <button type="button" class="btn" onClick={() => ir(paso + 1)}>Siguiente</button>}
      </div>
      <div class="muted" style={{ fontSize: '12px', textAlign: 'center' }}>Todo se guarda al momento: puedes cerrar y seguir luego.</div>
    </Ventana>
  );
}

type Intenta = (f: () => Promise<unknown>) => Promise<boolean>;

function Ingresos({ repo, mes, ingresos, redondeo, intenta }: { repo: Repo; mes: Mes; ingresos: import('../data/db').Ingreso[]; redondeo: boolean; intenta: Intenta }) {
  const [concepto, setConcepto] = useState('');
  const [imp, setImp] = useState('');
  const add = async () => { if (await intenta(() => repo.guardarIngreso(mes.id, { concepto, importe: leer(imp) }))) { setConcepto(''); setImp(''); } };
  return (
    <>
      <div class="muted" style={{ fontSize: '13px' }}>① Lo que cobras este mes (nómina, extras…). Viene copiado del mes anterior: revisa y cambia lo que haga falta.</div>
      <div class="lista">
        {ingresos.map((i) => (
          <div class="item" key={i.id}>
            <span>{i.concepto}</span>
            <span style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <Euros c={i.importe} redondeo={redondeo} />
              <button type="button" class="chip-btn" aria-label={`Quitar ${i.concepto}`} onClick={() => intenta(() => repo.quitarLinea('ingresos', i.id))}>✕</button>
            </span>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '6px' }}>
        <input class="campo" placeholder="Concepto" value={concepto} onInput={(e) => setConcepto((e.target as HTMLInputElement).value)} />
        <input class="campo" style={{ width: '120px' }} inputMode="decimal" placeholder="Importe" value={imp} onInput={(e) => setImp((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button type="button" class="btn sec" disabled={!concepto.trim() || leer(imp) <= 0} onClick={add}>+</button>
      </div>
      <div class="fila" style={{ fontWeight: 600 }}><span>① Total ingresos</span><Euros c={ingresos.reduce((a, i) => a + i.importe, 0)} redondeo={redondeo} /></div>
    </>
  );
}

/** «· estimado · cada 2 meses · mismo mes del año anterior» */
function detalleEstimado(f: GastoFijo): string {
  return '· estimado'
    + (f.frecuencia === 'bimestral' ? ' · cada 2 meses' : '')
    + (f.estimar === 'mismo_mes' ? ' · media del mismo mes' : '');
}

function Fijos({ repo, mes, fijos, conceptos, redondeo, intenta }: { repo: Repo; mes: Mes; fijos: import('../data/db').GastoFijo[]; conceptos: Concepto[]; redondeo: boolean; intenta: Intenta }) {
  const opciones = conceptos.filter((c) => c.ambito === 'fijo' && !c.oculto);
  const [concepto, setConcepto] = useState(opciones[0]?.id ?? '');
  const [imp, setImp] = useState('');
  const [estimado, setEstimado] = useState(false);
  const [frecuencia, setFrecuencia] = useState<FrecuenciaFijo>('mensual');
  const [estimar, setEstimar] = useState<EstimarFijo>('media3');
  const nombre = (id: string) => conceptos.find((c) => c.id === id)?.nombre ?? '—';
  const [editando, setEditando] = useState<string | null>(null);
  const limpiar = () => { setImp(''); setEditando(null); };
  const add = async () => {
    const tipo = estimado ? 'estimado' : 'invariable';
    if (await intenta(() => repo.guardarFijo(mes.id, { id: editando ?? undefined, concepto_id: concepto, importe: leer(imp), tipo, frecuencia, estimar }))) limpiar();
  };
  /** Tocar un gasto fijo lo pasa al formulario para cambiarlo. */
  const editar = (f: GastoFijo) => {
    setEditando(f.id); setConcepto(f.concepto_id); setImp(formatEuros(f.importe).replace(' €', ''));
    setEstimado(f.tipo === 'estimado'); setFrecuencia(f.frecuencia ?? 'mensual'); setEstimar(f.estimar ?? 'media3');
  };
  return (
    <>
      <div class="muted" style={{ fontSize: '13px' }}>② Pagos fijos del mes. Marca «estimado» los que varían (luz, agua…): cuando llegue la factura podrás poner el importe real. Toca uno para cambiarlo.</div>
      <div class="lista">
        {fijos.map((f) => (
          <div class="item" key={f.id}>
            {f.compra_id || f.imprevisto_id
              ? <span>{f.nombre ?? nombre(f.concepto_id)} {f.tipo === 'estimado' && <small class="muted">· estimado</small>}</span>
              : <button type="button" class="enlace-item" aria-label={`Cambiar ${f.nombre ?? nombre(f.concepto_id)}`} onClick={() => editar(f)}>
                  {f.nombre ?? nombre(f.concepto_id)} {f.tipo === 'estimado' && <small class="muted">{detalleEstimado(f)}</small>}
                </button>}
            <span style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <Euros c={f.importe} redondeo={redondeo} />
              <button type="button" class="chip-btn" aria-label="Quitar" onClick={() => intenta(() => repo.quitarLinea('fijos', f.id))}>✕</button>
            </span>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        <select class="campo" style={{ flex: '1 1 160px' }} value={concepto} aria-label="Concepto" onChange={(e) => setConcepto((e.target as HTMLSelectElement).value)}>
          {opciones.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <input class="campo" style={{ width: '110px' }} inputMode="decimal" placeholder="Importe" value={imp} onInput={(e) => setImp((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button type="button" class="btn sec" disabled={!concepto || leer(imp) <= 0} onClick={add}>{editando ? 'Guardar' : '+'}</button>
        {editando && <button type="button" class="btn sec" onClick={limpiar}>Cancelar</button>}
      </div>
      <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '13px' }}>
        <input type="checkbox" checked={estimado} onChange={(e) => setEstimado((e.target as HTMLInputElement).checked)} /> Importe estimado (varía cada mes)
      </label>
      {estimado && (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <select class="campo" style={{ flex: '1 1 140px' }} value={frecuencia} aria-label="Cada cuánto llega la factura"
            onChange={(e) => setFrecuencia((e.target as HTMLSelectElement).value as FrecuenciaFijo)}>
            <option value="mensual">Mensual</option>
            <option value="bimestral">Cada 2 meses</option>
          </select>
          <select class="campo" style={{ flex: '2 1 220px' }} value={estimar} aria-label="Importe propuesto el próximo mes"
            onChange={(e) => setEstimar((e.target as HTMLSelectElement).value as EstimarFijo)}>
            <option value="media3">Media de las 3 últimas facturas</option>
            <option value="mismo_mes">Media del mismo mes (últimos 3 años)</option>
          </select>
        </div>
      )}
      {estimado && (
        <div class="muted" style={{ fontSize: '12px' }}>
          {`Aparecerá sola ${frecuencia === 'bimestral' ? 'cada 2 meses' : 'cada mes'}, con el importe propuesto. Siempre puedes cambiarlo al preparar el mes.`}
        </div>
      )}
      <div class="muted" style={{ fontSize: '12px' }}>¿Falta un concepto? Añádelo en Ajustes › Conceptos › Gastos fijos.</div>
      <div class="fila" style={{ fontWeight: 600 }}><span>② Total gastos fijos</span><Euros c={fijos.reduce((a, f) => a + f.importe, 0)} redondeo={redondeo} /></div>
    </>
  );
}

function Opcion({ repo, mes, income, fixed, semanas, intenta }: { repo: Repo; mes: Mes; income: Cents; fixed: Cents; semanas: number; intenta: Intenta }) {
  const [opcion, setOpcion] = useState(mes.opcion);
  const [txt, setTxt] = useState(() => {
    const v = mes.opcion === 'B' ? mes.ahorroPrevio : mes.opcion === 'C' ? mes.gastoSemanal : null;
    return v ? formatEuros(v).replace(' €', '') : '';
  });
  const valor = leer(txt);
  const guardar = (o: 'A' | 'B' | 'C', v: Cents | null) => intenta(() => repo.elegirOpcion(mes.id, o, v));
  let previsto: Cents | null = null;
  if (opcion === 'C' && valor > 0) {
    try { previsto = plannedSavingFromWeekly(income, fixed, valor, semanas); } catch { previsto = null; }
  }
  return (
    <>
      <div class="muted" style={{ fontSize: '13px' }}>① − ② = <b><Euros c={income - fixed} /></b>. Elige cómo ahorrar este mes ({semanas} semanas).</div>
      {(['A', 'B', 'C'] as const).map((o) => (
        <label key={o} class="tarjeta pad" style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', borderColor: opcion === o ? 'var(--acento)' : undefined }}>
          <input type="radio" name="opcion" checked={opcion === o} style={{ marginTop: '4px' }}
            onChange={() => { setOpcion(o); setTxt(''); guardar(o, null); }} />
          <span>
            <b>Opción {o}</b>{' '}
            {o === 'A' && 'Ahorras lo que sobre al final del mes.'}
            {o === 'B' && 'Apartas un ahorro ③ al empezar; el resto es tu presupuesto.'}
            {o === 'C' && 'Fijas cuánto prevés gastar por semana; la app calcula el ahorro previsto.'}
          </span>
        </label>
      ))}
      {opcion !== 'A' && (
        <>
          <label class="etq" for="op-valor">{opcion === 'B' ? '③ Ahorro previo' : 'Gasto previsto por semana'}</label>
          <input id="op-valor" class="campo" inputMode="decimal" value={txt} placeholder="0,00"
            onInput={(e) => setTxt((e.target as HTMLInputElement).value)} onBlur={() => guardar(opcion, valor || null)} />
          {opcion === 'C' && valor > 0 && (
            <div class="aviso">
              {previsto === null
                ? <>Con <Euros c={valor} /> × {semanas} semanas te pasas de ① − ②.</>
                : <>Monedero del mes: <b><Euros c={valor * semanas} /></b> · ③ ahorro previsto: <b><Euros c={previsto} /></b></>}
            </div>
          )}
          {opcion === 'B' && valor > income - fixed && <div class="aviso">③ no puede superar ① − ②.</div>}
        </>
      )}
    </>
  );
}

function Objetivos({ repo, mes, intenta }: { repo: Repo; mes: Mes; intenta: Intenta }) {
  const lista = (useLive(() => repo.db.objetivos.where('mes_id').equals(mes.id).toArray(), [mes.id]) ?? []).filter((o) => !o.borrado);
  const metas = (useLive(() => repo.db.metas.where('anio').equals(mes.year).toArray(), [mes.year]) ?? []).filter((m) => !m.borrado && !m.hecha);
  const [obj, setObj] = useState('');
  const [pro, setPro] = useState('');
  const bloque = (tipo: 'objetivo' | 'promesa', val: string, set: (v: string) => void, titulo: string, ej: string) => {
    const items = lista.filter((o) => o.tipo === tipo);
    const add = async () => { if (await intenta(() => repo.guardarObjetivo(mes.id, { tipo, texto: val }))) set(''); };
    return (
      <div>
        <div class="fila"><b>{titulo}</b><small class="muted">{items.length}/3</small></div>
        <div class="lista">
          {items.map((o) => (
            <div class="item" key={o.id}>
              <span>{o.texto}</span>
              <button type="button" class="chip-btn" aria-label="Quitar" onClick={() => repo.quitarLinea('objetivos', o.id)}>✕</button>
            </div>
          ))}
        </div>
        {items.length < 3 && (
          <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
            <input class="campo" placeholder={ej} value={val} onInput={(e) => set((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
            <button type="button" class="btn sec" disabled={!val.trim()} onClick={add}>+</button>
          </div>
        )}
      </div>
    );
  };
  return (
    <>
      <div class="muted" style={{ fontSize: '13px' }}>Opcional. Hasta tres de cada. Al cerrar el mes te preguntará si los cumpliste.</div>
      {metas.length > 0 && (
        <div class="aviso" style={{ fontSize: '13px' }}>
          <b>Tus metas del año:</b> {metas.map((m) => m.texto).join(' · ')}
        </div>
      )}
      {bloque('objetivo', obj, setObj, 'Objetivos', 'Por ejemplo: llevar comida de casa 3 días')}
      {bloque('promesa', pro, setPro, 'Promesas', 'Por ejemplo: no pedir comida a domicilio')}
    </>
  );
}

function Confirmar({ repo, mes, datos, redondeo, intenta, onHecho }: { repo: Repo; mes: Mes; datos: Datos; redondeo: boolean; intenta: Intenta; onHecho: () => void }) {
  let b = null;
  let fallo: string | null = null;
  try { b = budgetDeBorrador(datos, mes); } catch (e) { fallo = (e as Error).message; }
  return (
    <>
      {b && (
        <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div class="fila"><span>① Ingresos</span><Euros c={b.income} redondeo={redondeo} /></div>
          <div class="fila"><span>② Gastos fijos</span><Euros c={b.fixed} redondeo={redondeo} /></div>
          {mes.opcion !== 'A' && <div class="fila"><span>③ {mes.opcion === 'C' ? 'Ahorro previsto' : 'Ahorro previo'}</span><Euros c={b.plannedSaving} redondeo={redondeo} /></div>}
          {b.carryover !== 0 && <div class="fila"><span>Arrastre del mes anterior</span><Euros c={b.carryover} redondeo={redondeo} /></div>}
          <div class="fila cifra quedan" style={{ fontSize: '20px' }}><span>④ Disponible</span><Euros c={b.available} redondeo={redondeo} /></div>
          <div class="muted" style={{ fontSize: '12px' }}>④ será el monedero de la semana 1. Opción {mes.opcion}.</div>
        </div>
      )}
      {fallo && <div class="aviso">Revisa el paso 3: {fallo}</div>}
      <button type="button" class="btn" disabled={!b} onClick={async () => { if (await intenta(() => repo.confirmarMes(mes.id))) onHecho(); }}>Confirmar y abrir el mes</button>
    </>
  );
}
