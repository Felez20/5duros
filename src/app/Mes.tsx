/**
 * Ver › Mes: estado del mes, ① a ④, semanas, categorías, objetivos, gastos
 * fijos (factura real), calendario y notas, hucha y tarjeta de crédito.
 */
import { useState } from 'preact/hooks';
import { addDays, firstUsableMonth, formatDate, isoWeekday, weekOfDate, type LocalDate } from '../core/calendar';
import { festivosEntre } from '../core/festivos';
import { parseEuros, type Cents } from '../core/money';
import { CATEGORIES } from '../core/month';
import { mesId } from '../data/db';
import { fijosDe, ingresosNormales, mesAnterior, mesSiguiente, presupuestoDe, resultadoDe, saldoHucha, ahorroDe, cierreDe } from '../data/cuentas';
import { useLive } from '../data/repo';
import { CATEGORIA, MESES, capital, diaCorto, rangoCorto, DIAS_CORTOS } from './textos';
import { Euros, Ventana, catColor } from './piezas';
import { maxCategoria, vistaMes } from './vista';
import type { Props } from './Ver';
import { Preparar } from './Preparar';
import { Cerrar } from './Cerrar';

export function MesPanel(p: Props & { fecha: LocalDate; onSemana: (f: LocalDate) => void }) {
  const { month } = weekOfDate(p.fecha);
  const id = mesId(month.year, month.month);
  const mes = p.datos.meses.find((m) => m.id === id);
  const objetivos = useLive(() => p.repo.db.objetivos.where('mes_id').equals(id).toArray(), [id]) ?? [];
  const dias = useLive(() => p.repo.db.dias.where('mes_id').equals(id).toArray(), [id]) ?? [];
  const notas = useLive(() => p.repo.db.notas.where('mes_id').equals(id).toArray(), [id]) ?? [];
  const compras = useLive(() => p.repo.db.compras.toArray(), []) ?? [];
  const [preparar, setPreparar] = useState(false);
  const [cerrar, setCerrar] = useState(false);
  const [factura, setFactura] = useState<string | null>(null);
  const [hucha, setHucha] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const v = vistaMes(p.expenses, p.fecha, p.presupuesto);
  const b = presupuestoDe(p.datos, id);
  const r = resultadoDe(p.datos, id);
  const max = maxCategoria(v.porCategoria);
  const actual = weekOfDate(p.hoy).month;
  const idActual = mesId(actual.year, actual.month);
  const esActualOSiguiente = id === idActual || id === mesSiguiente(idActual);
  const prev = p.datos.meses.find((m) => m.id === mesAnterior(id));
  const terminado = p.hoy > month.end;
  const primero = firstUsableMonth(p.hoy).start;
  const antesDelPrimero = !p.modoPrueba && p.datos.meses.length === 0 && month.start < primero;

  const empezar = async () => {
    try {
      await p.repo.prepararMes(month.year, month.month);
      setPreparar(true);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  let estado;
  if (!mes) {
    estado = (
      <div class="aviso" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <b>Este mes aún no está preparado.</b>
        {prev && prev.estado !== 'cerrado' ? (
          <span>Antes hay que cerrar {MESES[prev.month - 1]}. Mientras, puedes seguir apuntando gastos.</span>
        ) : antesDelPrimero ? (
          <span>Tu primer mes es el que empieza el lunes {formatDate(primero)}. Ve al mes siguiente para prepararlo.</span>
        ) : esActualOSiguiente ? (
          <button type="button" class="btn" onClick={empezar}>Preparar {MESES[month.month - 1]}</button>
        ) : (
          <span class="muted">Solo se prepara el mes en curso o el siguiente.</span>
        )}
      </div>
    );
  } else if (mes.estado === 'borrador') {
    estado = (
      <div class="aviso" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <b>Mes en preparación.</b>
        <span>Gastos apuntados: sí. Monedero: pendiente hasta confirmar.</span>
        <button type="button" class="btn" onClick={() => setPreparar(true)}>Seguir preparando</button>
      </div>
    );
  } else if (mes.estado === 'abierto') {
    estado = (terminado || p.modoPrueba) && (
      <div class="aviso" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <b>{terminado ? 'El mes ha terminado.' : 'Modo de prueba: puedes cerrar el mes antes de que acabe.'}</b>
        <button type="button" class="btn" onClick={() => setCerrar(true)}>Cerrar {MESES[month.month - 1]}</button>
      </div>
    );
  } else {
    const c = cierreDe(p.datos, id);
    estado = (
      <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <b>Mes cerrado y bloqueado</b>
        <div class="fila"><span>Saldo final</span><Euros c={c?.saldo ?? 0} redondeo={p.redondeo} /></div>
        <div class="fila quedan" style={{ fontWeight: 600 }}><span>Ahorro del mes</span><Euros c={ahorroDe(p.datos, id)} redondeo={p.redondeo} /></div>
        {c?.reflexion && <div class="muted" style={{ fontSize: '13px' }}>«{c.reflexion}»</div>}
      </div>
    );
  }

  const fijos = fijosDe(p.datos, id);
  const objs = objetivos.filter((o) => !o.borrado);
  const comprasVivas = compras.filter((c) => !c.borrado && (c.estado === 'pendiente' || c.fecha >= month.start && c.fecha <= month.end));

  return (
    <>
      {estado}
      {error && <div class="aviso" role="alert">{error}</div>}

      <div class={p.ancha ? 'resumen3' : ''} style={p.ancha ? {} : { display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div class="fila"><span>① Ingresos</span><Euros c={b?.income ?? null} redondeo={p.redondeo} /></div>
          <div class="fila"><span>② Gastos fijos</span><Euros c={b?.fixed ?? null} redondeo={p.redondeo} /></div>
          {mes && mes.opcion !== 'A' && <div class="fila"><span>③ {mes.opcion === 'C' ? 'Ahorro previsto' : 'Ahorro previo'}</span><Euros c={b?.plannedSaving ?? null} redondeo={p.redondeo} /></div>}
          {b && b.carryover !== 0 && <div class="fila"><span>Arrastre del mes anterior</span><Euros c={b.carryover} redondeo={p.redondeo} /></div>}
          {b && b.fromPiggy !== 0 && <div class="fila"><span>Sacado de la hucha</span><Euros c={b.fromPiggy} redondeo={p.redondeo} /></div>}
          <div class="fila" style={{ fontWeight: 600 }}><span>④ Disponible para el mes</span><Euros c={b?.available ?? null} redondeo={p.redondeo} /></div>
          <div class="fila"><span>⑤ Gastado</span><Euros c={v.gastado} redondeo={p.redondeo} /></div>
          <div class="fila quedan" style={{ fontWeight: 600 }}><span>Queda</span><Euros c={r ? r.balance : null} redondeo={p.redondeo} /></div>
        </div>

        <div class="tarjeta" style={{ padding: '0 12px' }}>
          <div class="muted" style={{ fontSize: '12px', paddingTop: '8px' }}>Semana · gastado · monedero al empezar</div>
          <div class="lista">
            {v.semanas.map((w) => (
              <button type="button" class="item" key={w.index} onClick={() => p.onSemana(w.start)}>
                <span>S{w.index} · {rangoCorto(w.start, w.end)}</span>
                <span class="num">{w.start > p.hoy ? '–' : <><Euros c={w.spent} redondeo={p.redondeo} /> · <Euros c={w.wallet} redondeo={p.redondeo} /></>} ›</span>
              </button>
            ))}
          </div>
        </div>

        <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {CATEGORIES.map((cat) => (
            <div key={cat}>
              <div class="fila" style={{ fontSize: '13px' }}><span>{CATEGORIA[cat]}</span><b><Euros c={v.porCategoria[cat]} redondeo={p.redondeo} /></b></div>
              <div class="barra" style={{ height: '8px', marginTop: '3px' }}>
                <div style={{ width: `${Math.round((v.porCategoria[cat] / max) * 100)}%`, background: catColor(cat) }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {objs.length > 0 && (
        <div class="tarjeta pad">
          <h2 class="titulo" style={{ fontSize: '16px', marginTop: 0 }}>Objetivos y promesas</h2>
          {objs.map((o) => (
            <label key={o.id} class="item" style={{ justifyContent: 'flex-start', gap: '10px' }}>
              <input type="checkbox" checked={o.cumplido} disabled={mes?.estado === 'cerrado'} style={{ width: '22px', height: '22px' }}
                onChange={(e) => p.repo.marcarObjetivo(o.id, (e.target as HTMLInputElement).checked)} />
              <span><small class="muted">{o.tipo === 'objetivo' ? 'Objetivo' : 'Promesa'} · </small>{o.texto}</span>
            </label>
          ))}
        </div>
      )}

      {mes && mes.estado !== 'borrador' && (
        <div class="tarjeta pad">
          <h2 class="titulo" style={{ fontSize: '16px', marginTop: 0 }}>Ingresos y gastos fijos</h2>
          <div class="lista">
            {ingresosNormales(p.datos, id).map((i) => (
              <div class="item" key={i.id}><span>{i.concepto}</span><Euros c={i.importe} redondeo={p.redondeo} /></div>
            ))}
            {fijos.map((f) => {
              const c = p.conceptos.get(f.concepto_id);
              return (
                <div class="item" key={f.id}>
                  <span>{f.nombre ?? c?.nombre ?? '—'} <small class="muted">{f.tipo === 'estimado' ? (f.real === null ? '· estimado' : `· real ${(f.real / 100).toFixed(2).replace('.', ',')} €`) : ''}</small></span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Euros c={-f.importe} redondeo={p.redondeo} />
                    {f.tipo === 'estimado' && mes.estado === 'abierto' && (
                      <button type="button" class="chip-btn" onClick={() => setFactura(f.id)}>{f.real === null ? 'Factura real' : 'Cambiar'}</button>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Calendario p={p} id={id} dias={dias.filter((d) => !d.borrado)} notas={notas.filter((n) => !n.borrado)} />

      <div class={p.ancha ? 'resumen3' : ''} style={p.ancha ? { gridTemplateColumns: '1fr 2fr' } : { display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <h2 class="titulo" style={{ fontSize: '16px', marginTop: 0 }}>Hucha</h2>
          <div class="cifra" style={{ fontSize: '22px' }}><Euros c={saldoHucha(p.datos)} redondeo={p.redondeo} /></div>
          <div class="muted" style={{ fontSize: '12px' }}>Separada del ahorro. Lo que saques suma al ④ de este mes.</div>
          {mes?.estado === 'abierto' && id === idActual && saldoHucha(p.datos) > 0 && (
            <button type="button" class="btn sec" onClick={() => setHucha(true)}>Sacar al presupuesto</button>
          )}
        </div>
        <div class="tarjeta pad">
          <h2 class="titulo" style={{ fontSize: '16px', marginTop: 0 }}>Tarjeta de crédito</h2>
          {comprasVivas.length === 0 && <div class="muted" style={{ fontSize: '13px' }}>Sin compras. Se apuntan en Apuntar › Crédito y no restan del monedero hasta el cargo.</div>}
          <div class="lista">
            {comprasVivas.map((c) => (
              <CompraFila key={c.id} c={c} p={p} />
            ))}
          </div>
        </div>
      </div>

      {preparar && mes && <Preparar repo={p.repo} mes={mes} datos={p.datos} conceptos={p.conceptosLista} hoy={p.hoy} redondeo={p.redondeo} onCerrar={() => setPreparar(false)} />}
      {cerrar && mes && <Cerrar repo={p.repo} mes={mes} datos={p.datos} objetivos={objs} hoy={p.hoy} redondeo={p.redondeo} onCerrar={() => setCerrar(false)} />}
      {factura && <FacturaReal p={p} fijoId={factura} onCerrar={() => setFactura(null)} />}
      {hucha && <SacarHucha p={p} max={saldoHucha(p.datos)} onCerrar={() => setHucha(false)} />}
    </>
  );
}

function CompraFila({ c, p }: { c: import('../data/db').CompraCredito; p: Props }) {
  const [error, setError] = useState<string | null>(null);
  const toca = c.estado === 'pendiente' && c.diaCargo <= p.hoy;
  const resolver = async (como: 'gasto' | 'fijo') => {
    try { await p.repo.resolverCompra(c.id, como, p.hoy); } catch (e) { setError((e as Error).message); }
  };
  return (
    <div style={{ padding: '8px 0', display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <div class="fila">
        <span>{c.concepto} <small class="muted">· {c.tarjeta || 'tarjeta'} · cargo {diaCorto(c.diaCargo)}</small></span>
        <Euros c={c.importe + c.interes} redondeo={p.redondeo} />
      </div>
      {c.estado === 'resuelta' ? (
        <small class="muted">Resuelta: {c.resolucion === 'gasto' ? 'apuntada como gasto' : 'gasto fijo del mes siguiente'}</small>
      ) : (
        <>
          {toca && <small class="quedan">Hoy toca el cargo. ¿Cómo lo apuntas?</small>}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button type="button" class="chip-btn" onClick={() => resolver('gasto')}>Gasto de hoy (Extras)</button>
            <button type="button" class="chip-btn" onClick={() => resolver('fijo')}>Gasto fijo del mes siguiente</button>
          </div>
        </>
      )}
      {error && <div class="aviso" role="alert">{error}</div>}
    </div>
  );
}

function FacturaReal({ p, fijoId, onCerrar }: { p: Props; fijoId: string; onCerrar: () => void }) {
  const f = p.datos.fijos.find((x) => x.id === fijoId)!;
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  let real: Cents = 0;
  try { real = texto ? parseEuros(texto) : 0; } catch { real = 0; }
  const dif = real - f.importe;
  return (
    <Ventana titulo="Factura real" onCerrar={onCerrar}>
      <div>{f.nombre ?? p.conceptos.get(f.concepto_id)?.nombre}: estimado <Euros c={f.importe} /></div>
      <input class="campo" inputMode="decimal" placeholder="Importe real" autoFocus value={texto} onInput={(e) => setTexto((e.target as HTMLInputElement).value)} aria-label="Importe real en euros" />
      {real > 0 && (
        <div class="aviso">
          {dif > 0 && <>Es mayor: se apuntará sola una «Diferencia de factura» de <Euros c={dif} /> en Extras, hoy.</>}
          {dif < 0 && <>Es menor: <Euros c={-dif} /> se suman al ahorro del mes.</>}
          {dif === 0 && <>Coincide con lo estimado.</>}
          {' '}② y ④ no cambian.
        </div>
      )}
      {error && <div class="aviso" role="alert">{error}</div>}
      <button type="button" class="btn" disabled={real <= 0} onClick={async () => {
        try { await p.repo.facturaReal(fijoId, real, p.hoy); onCerrar(); } catch (e) { setError((e as Error).message); }
      }}>Guardar</button>
    </Ventana>
  );
}

function SacarHucha({ p, max, onCerrar }: { p: Props; max: Cents; onCerrar: () => void }) {
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  let v: Cents = 0;
  try { v = texto ? parseEuros(texto) : 0; } catch { v = 0; }
  return (
    <Ventana titulo="Sacar de la hucha" onCerrar={onCerrar}>
      <div>Hay <Euros c={max} /> en la hucha. Lo que saques suma al ④ de este mes y al monedero de esta semana. No cuenta como ingreso ni cambia el ahorro.</div>
      <input class="campo" inputMode="decimal" placeholder="Importe" autoFocus value={texto} onInput={(e) => setTexto((e.target as HTMLInputElement).value)} aria-label="Importe en euros" />
      {error && <div class="aviso" role="alert">{error}</div>}
      <button type="button" class="btn" disabled={v <= 0 || v > max} onClick={async () => {
        try { await p.repo.sacarDeHucha(p.hoy, v); onCerrar(); } catch (e) { setError((e as Error).message); }
      }}>Sacar</button>
    </Ventana>
  );
}

const TIPO_DIA = { festivo: 'Festivo', vacaciones: 'Vacaciones', celebracion: 'Celebración' } as const;
const MARCA_DIA = { festivo: '●', vacaciones: '▲', celebracion: '★' } as const;

function Calendario({ p, id, dias, notas }: {
  p: Props & { fecha: LocalDate }; id: string;
  dias: import('../data/db').DiaMarcado[]; notas: import('../data/db').Nota[];
}) {
  const { month } = weekOfDate(p.fecha);
  const [dia, setDia] = useState<LocalDate | null>(null);
  const [tipo, setTipo] = useState<keyof typeof TIPO_DIA>('festivo');
  const [texto, setTexto] = useState('');
  const [nota, setNota] = useState('');
  const [tarea, setTarea] = useState(true);
  const fechas: LocalDate[] = [];
  for (let f = month.start; f <= month.end; f = addDays(f, 1)) fechas.push(f);
  // Festivos de Barcelona que pone la app; si ya marcaste ese día como festivo, manda tu marca.
  const auto = festivosEntre(month.start, month.end).filter((f) => !dias.some((d) => d.fecha === f.fecha && d.tipo === 'festivo'));
  return (
    <div class={p.ancha ? 'resumen3' : ''} style={p.ancha ? { gridTemplateColumns: '3fr 2fr' } : { display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div class="tarjeta pad">
        <h2 class="titulo" style={{ fontSize: '16px', marginTop: 0 }}>Calendario de {MESES[month.month - 1]}</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '4px', textAlign: 'center' }}>
          {DIAS_CORTOS.map((d) => <div key={d} class="muted" style={{ fontSize: '12px' }}>{d}</div>)}
          {fechas.map((f) => {
            const fa = auto.find((x) => x.fecha === f);
            const marcas: { tipo: keyof typeof TIPO_DIA }[] = [...(fa ? [{ tipo: 'festivo' as const }] : []), ...dias.filter((d) => d.fecha === f)];
            const otroMes = Number(f.slice(5, 7)) !== month.month;
            return (
              <button type="button" key={f} onClick={() => setDia(f)} aria-label={`${diaCorto(f)}${marcas.length ? ', ' + marcas.map((m) => TIPO_DIA[m.tipo]).join(', ') : ''}`}
                style={{ minHeight: '44px', border: f === p.hoy ? '2px solid var(--acento)' : '1px solid var(--linea)', borderRadius: '6px', background: marcas.length ? 'var(--acento-suave)' : 'transparent', color: otroMes ? 'var(--tinta-2)' : 'inherit', fontWeight: isoWeekday(f) >= 6 ? 600 : 400 }}>
                {Number(f.slice(8))}{marcas.length > 0 && <span style={{ display: 'block', fontSize: '10px', color: 'var(--acento)' }}>{marcas.map((m) => MARCA_DIA[m.tipo]).join('')}</span>}
              </button>
            );
          })}
        </div>
        <div class="muted" style={{ fontSize: '12px', marginTop: '6px' }}>● festivo · ▲ vacaciones · ★ celebración. Toca un día para marcarlo.</div>
        {dias.length + auto.length > 0 && (
          <div class="lista" style={{ marginTop: '6px' }}>
            {[...auto.map((a) => ({ a, fecha: a.fecha })), ...dias.map((d) => ({ d, fecha: d.fecha }))]
              .sort((x, y) => x.fecha.localeCompare(y.fecha))
              .map((x) => 'a' in x ? (
                <div class="item" key={`auto-${x.a.fecha}`} style={{ fontSize: '13px' }}>
                  <span>{MARCA_DIA.festivo} {capital(diaCorto(x.a.fecha))} · <span>{x.a.nombre}</span>{x.a.local && <span class="muted"> · Barcelona</span>}{!x.a.oficial && <span class="muted"> · previsto</span>}</span>
                </div>
              ) : (
                <div class="item" key={x.d.id} style={{ fontSize: '13px' }}>
                  <span>{MARCA_DIA[x.d.tipo]} {capital(diaCorto(x.d.fecha))} · {TIPO_DIA[x.d.tipo]}{x.d.texto ? `: ${x.d.texto}` : ''}</span>
                  <button type="button" class="chip-btn" onClick={() => p.repo.quitarLinea('dias', x.d.id)} aria-label="Quitar marca">✕</button>
                </div>
              ))}
          </div>
        )}
      </div>
      <div class="tarjeta pad">
        <h2 class="titulo" style={{ fontSize: '16px', marginTop: 0 }}>Notas</h2>
        <div class="lista">
          {notas.map((n) => (
            <div class="item" key={n.id} style={{ justifyContent: 'flex-start', gap: '10px' }}>
              {n.esTarea && <input type="checkbox" checked={n.hecha} style={{ width: '22px', height: '22px', flex: 'none' }} aria-label="Hecha" onChange={(e) => p.repo.marcarNota(n.id, (e.target as HTMLInputElement).checked)} />}
              <span style={{ flex: 1, textDecoration: n.hecha ? 'line-through' : 'none', opacity: n.hecha ? 0.6 : 1 }}>{n.texto}</span>
              <button type="button" class="chip-btn" onClick={() => p.repo.quitarLinea('notas', n.id)} aria-label="Quitar nota">✕</button>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
          <input class="campo" placeholder="Nota o tarea" value={nota} onInput={(e) => setNota((e.target as HTMLInputElement).value)}
            onKeyDown={async (e) => { if (e.key === 'Enter') { await p.repo.guardarNota(id, nota, tarea); setNota(''); } }} />
          <button type="button" class="btn sec" disabled={!nota.trim()} onClick={async () => { await p.repo.guardarNota(id, nota, tarea); setNota(''); }}>Añadir</button>
        </div>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '13px', marginTop: '6px' }}>
          <input type="checkbox" checked={tarea} onChange={(e) => setTarea((e.target as HTMLInputElement).checked)} /> Es una tarea (con casilla)
        </label>
      </div>
      {dia && (
        <Ventana titulo={capital(diaCorto(dia))} onCerrar={() => setDia(null)} hoja>
          <div class="seg" role="group" aria-label="Tipo de día">
            {(Object.keys(TIPO_DIA) as (keyof typeof TIPO_DIA)[]).map((k) => (
              <button type="button" key={k} aria-pressed={tipo === k} onClick={() => setTipo(k)}>{TIPO_DIA[k]}</button>
            ))}
          </div>
          <input class="campo" placeholder="Texto (opcional)" value={texto} onInput={(e) => setTexto((e.target as HTMLInputElement).value)} />
          <button type="button" class="btn" onClick={async () => { await p.repo.marcarDia(id, dia, tipo, texto); setTexto(''); setDia(null); }}>Marcar día</button>
        </Ventana>
      )}
    </div>
  );
}
