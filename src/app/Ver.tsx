/**
 * Ver (F3.2, F3.4, F3.5, D4): día, semana y mes con el monedero.
 * iPhone: barras por categoría y lista de días. iPad y ordenador: cuadrícula
 * días × categorías con el detalle de la celda elegida debajo.
 */
import { useState } from 'preact/hooks';
import { addDays, weekOfDate, type LocalDate } from '../core/calendar';
import { CATEGORIES, type Category } from '../core/month';
import { formatEuros } from '../core/money';
import type { Concepto, Gasto } from '../data/db';
import { CATEGORIA, DIAS_CORTOS, MESES, capital, diaCorto, rangoCorto } from './textos';
import { Euros, Marca, catColor } from './piezas';
import { maxCategoria, vistaMes, vistaSemana } from './vista';
import type { Expense } from '../core/month';

type Periodo = 'dia' | 'semana' | 'mes';

interface Props {
  gastos: Gasto[];
  expenses: Expense[];
  conceptos: Map<string, Concepto>;
  hoy: LocalDate;
  presupuesto: number | null;
  redondeo: boolean;
  ancha: boolean;
  onEditar: (g: Gasto) => void;
}

export function Ver(p: Props) {
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const [fecha, setFecha] = useState<LocalDate>(p.hoy);

  const mover = (dir: -1 | 1) => {
    if (periodo === 'dia') setFecha(addDays(fecha, dir));
    else if (periodo === 'semana') setFecha(addDays(fecha, 7 * dir));
    else {
      const { month } = weekOfDate(fecha);
      setFecha(dir < 0 ? addDays(month.start, -1) : addDays(month.end, 1));
    }
  };
  const { month, week } = weekOfDate(fecha);
  const titulo =
    periodo === 'dia'
      ? capital(diaCorto(fecha)) + (fecha === p.hoy ? ' (hoy)' : '')
      : periodo === 'semana'
        ? `Semana ${week.index} · ${rangoCorto(week.start, week.end)}`
        : `${capital(MESES[month.month - 1])} ${month.year}`;

  return (
    <div class="col">
      <div class="fila" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button type="button" class="chip-btn" aria-label="Anterior" onClick={() => mover(-1)}>‹</button>
          <h1 class="titulo" style={{ margin: '0 6px', fontSize: p.ancha ? '26px' : '19px' }}>{titulo}</h1>
          <button type="button" class="chip-btn" aria-label="Siguiente" onClick={() => mover(1)}>›</button>
          {fecha !== p.hoy && (
            <button type="button" class="chip-btn" style={{ marginLeft: '4px' }} onClick={() => setFecha(p.hoy)}>Hoy</button>
          )}
        </div>
        <div class="seg" role="group" aria-label="Periodo" style={{ minWidth: p.ancha ? '280px' : '100%' }}>
          {(['dia', 'semana', 'mes'] as Periodo[]).map((k) => (
            <button type="button" key={k} aria-pressed={periodo === k} onClick={() => setPeriodo(k)}>
              {k === 'dia' ? 'Día' : k === 'semana' ? 'Semana' : 'Mes'}
            </button>
          ))}
        </div>
      </div>
      {periodo === 'dia' && <Dia {...p} fecha={fecha} />}
      {periodo === 'semana' && (p.ancha ? <SemanaAncha {...p} fecha={fecha} /> : <SemanaMovil {...p} fecha={fecha} />)}
      {periodo === 'mes' && <Mes {...p} fecha={fecha} onSemana={(f) => { setFecha(f); setPeriodo('semana'); }} />}
    </div>
  );
}

function MonederoCaja({ p, fecha, grande }: { p: Props; fecha: LocalDate; grande?: boolean }) {
  const s = vistaSemana(p.expenses, fecha, p.presupuesto);
  const m = s.monedero;
  const pct = m.inicio && m.inicio > 0 ? Math.min(100, Math.round((m.gastado / m.inicio) * 100)) : 0;
  return (
    <div style={{ textAlign: grande ? 'center' : 'left' }}>
      <div class="muted" style={{ fontSize: '12px' }}>Monedero de la semana {s.week.index}</div>
      {m.quedan === null ? (
        <>
          <div class="cifra" style={{ fontSize: '26px' }}>Gastado <Euros c={m.gastado} redondeo={p.redondeo} /></div>
          <div class="muted" style={{ fontSize: '12px' }}>Presupuesto del mes pendiente: se prepara en la iteración 3. Puedes poner uno de prueba en Ajustes.</div>
        </>
      ) : (
        <>
          <div class="cifra quedan" style={{ fontSize: grande ? '32px' : '26px' }}>Quedan <Euros c={m.quedan} redondeo={p.redondeo} /></div>
          <div class="muted" style={{ fontSize: '12px' }}>Gastado <Euros c={m.gastado} redondeo={p.redondeo} /> de <Euros c={m.inicio} redondeo={p.redondeo} /></div>
          <div class="barra" style={{ marginTop: '8px' }} role="img" aria-label={`${pct} % gastado`}><div style={{ width: `${pct}%` }} /></div>
        </>
      )}
    </div>
  );
}

function FilaGasto({ g, p }: { g: Gasto; p: Props }) {
  const c = p.conceptos.get(g.concepto_id);
  return (
    <button type="button" class="gasto-fila" onClick={() => p.onEditar(g)}
      aria-label={`${c?.nombre ?? ''}, ${CATEGORIA[g.categoria]}, ${formatEuros(g.importe)}. Editar`}>
      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Marca cat={g.categoria} />
        <span>{c?.nombre ?? '—'}{g.descripcion && <span class="desc">{g.descripcion}</span>}</span>
      </span>
      <Euros c={g.importe} redondeo={p.redondeo} />
    </button>
  );
}

function Dia(p: Props & { fecha: LocalDate }) {
  const del = p.gastos.filter((g) => g.fecha === p.fecha).sort((a, b) => a.creado.localeCompare(b.creado));
  const total = del.reduce((a, g) => a + g.importe, 0);
  return (
    <>
      <div class="tarjeta pad"><MonederoCaja p={p} fecha={p.fecha} /></div>
      <div class="tarjeta" style={{ padding: '4px 4px' }}>
        {del.length === 0 && <div class="pad muted">No hay gastos este día.</div>}
        {CATEGORIES.map((cat) => {
          const deCat = del.filter((g) => g.categoria === cat);
          if (!deCat.length) return null;
          return (
            <div key={cat}>
              <div class="fila pad" style={{ paddingBottom: '2px' }}>
                <b class="serif" style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}><Marca cat={cat} />{CATEGORIA[cat]}</b>
                <Euros c={deCat.reduce((a, g) => a + g.importe, 0)} redondeo={p.redondeo} />
              </div>
              {deCat.map((g) => <FilaGasto key={g.id} g={g} p={p} />)}
            </div>
          );
        })}
        <div class="fila pad" style={{ borderTop: '1px solid var(--linea)', fontWeight: 600 }}>
          <span>Total del día</span><Euros c={total} redondeo={p.redondeo} />
        </div>
      </div>
      <div class="muted" style={{ fontSize: '12px' }}>Toca un gasto para corregirlo o borrarlo.</div>
    </>
  );
}

function SemanaMovil(p: Props & { fecha: LocalDate }) {
  const s = vistaSemana(p.expenses, p.fecha, p.presupuesto);
  const max = maxCategoria(s.porCategoria);
  const [abierto, setAbierto] = useState<LocalDate | null>(p.hoy);
  return (
    <>
      <div class="tarjeta pad"><MonederoCaja p={p} fecha={p.fecha} grande /></div>
      {CATEGORIES.map((cat) => (
        <div key={cat}>
          <div class="fila" style={{ fontSize: '13px' }}>
            <span>{CATEGORIA[cat]}</span><b><Euros c={s.porCategoria[cat]} redondeo={p.redondeo} /></b>
          </div>
          <div class="barra" style={{ height: '10px', marginTop: '3px' }}>
            <div style={{ width: `${Math.round((s.porCategoria[cat] / max) * 100)}%`, background: catColor(cat) }} />
          </div>
        </div>
      ))}
      <div class="muted" style={{ fontSize: '12px', marginTop: '4px' }}>Por día (toca para ver los gastos)</div>
      {[...s.porDia].reverse().filter((d) => d.fecha <= p.hoy).map((d) => {
        const items = p.gastos.filter((g) => g.fecha === d.fecha);
        const open = abierto === d.fecha;
        return (
          <div key={d.fecha}>
            <button type="button" class={`dia-btn${d.fecha === p.hoy ? ' hoy' : ''}`} aria-expanded={open} onClick={() => setAbierto(open ? null : d.fecha)}>
              <span>{capital(diaCorto(d.fecha))}{d.fecha === p.hoy ? ' (hoy)' : ''}</span>
              <b><Euros c={d.total} redondeo={p.redondeo} /> {open ? '⌄' : '›'}</b>
            </button>
            {open && (items.length ? items.map((g) => <FilaGasto key={g.id} g={g} p={p} />) : <div class="gasto-fila muted">Sin gastos</div>)}
          </div>
        );
      })}
    </>
  );
}

function SemanaAncha(p: Props & { fecha: LocalDate }) {
  const s = vistaSemana(p.expenses, p.fecha, p.presupuesto);
  const mes = vistaMes(p.expenses, p.fecha, p.presupuesto);
  const [celda, setCelda] = useState<{ cat: Category; fecha: LocalDate }>({ cat: 'supervivencia', fecha: p.hoy >= s.week.start && p.hoy <= s.week.end ? p.hoy : s.week.start });
  const items = p.gastos.filter((g) => g.fecha === celda.fecha && g.categoria === celda.cat);
  const total = s.porDia.reduce((a, d) => a + d.total, 0);
  const sig = s.monedero.quedan;
  return (
    <>
      <div class="resumen3">
        <div class="tarjeta"><MonederoCaja p={p} fecha={p.fecha} /></div>
        <div class="tarjeta">
          <div class="muted" style={{ fontSize: '12px' }}>Gastado esta semana</div>
          <div class="cifra"><Euros c={total} redondeo={p.redondeo} /></div>
        </div>
        <div class="tarjeta">
          <div class="muted" style={{ fontSize: '12px' }}>{capital(MESES[mes.month.month - 1])} · disponible del mes</div>
          <div class="cifra"><Euros c={mes.disponible} redondeo={p.redondeo} /></div>
          <div class="muted" style={{ fontSize: '12px' }}>④ <Euros c={mes.presupuesto} redondeo={p.redondeo} /> · gastado <Euros c={mes.gastado} redondeo={p.redondeo} /></div>
        </div>
      </div>
      <div class="tarjeta" style={{ padding: '6px 14px' }}>
        <div class="tabla-wrap">
          <table class="semana">
            <thead>
              <tr>
                <th scope="col"><span class="oculto-visual">Categoría</span></th>
                {s.porDia.map((d, i) => (
                  <th scope="col" key={d.fecha} class={d.fecha === p.hoy ? 'hoy' : ''}>{DIAS_CORTOS[i]} {Number(d.fecha.slice(8))}</th>
                ))}
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {CATEGORIES.map((cat) => (
                <tr key={cat}>
                  <td class="cat"><span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Marca cat={cat} />{CATEGORIA[cat]}</span></td>
                  {s.porDia.map((d) => {
                    const v = d.porCategoria[cat];
                    return (
                      <td key={d.fecha} class={d.fecha === p.hoy ? 'hoy' : ''}>
                        <button type="button" aria-pressed={celda.cat === cat && celda.fecha === d.fecha}
                          aria-label={`${CATEGORIA[cat]}, ${diaCorto(d.fecha)}`} onClick={() => setCelda({ cat, fecha: d.fecha })}>
                          {v ? <Euros c={v} redondeo={p.redondeo} signo={false} /> : ''}
                        </button>
                      </td>
                    );
                  })}
                  <td class="tot"><Euros c={s.porCategoria[cat]} redondeo={p.redondeo} signo={false} /></td>
                </tr>
              ))}
              <tr style={{ fontWeight: 600 }}>
                <td class="cat">Total</td>
                {s.porDia.map((d) => (
                  <td key={d.fecha} class={`tot${d.fecha === p.hoy ? ' hoy' : ''}`}>{d.total ? <Euros c={d.total} redondeo={p.redondeo} signo={false} /> : d.fecha > p.hoy ? '–' : ''}</td>
                ))}
                <td class="tot"><Euros c={total} redondeo={p.redondeo} signo={false} /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="muted" style={{ fontSize: '12px', padding: '8px 4px' }}>Toca una celda para ver sus gastos. La columna de hoy va resaltada.</div>
      </div>
      <div class="tarjeta pad" style={{ display: 'flex', gap: '24px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ width: '200px' }}>
          <div class="muted" style={{ fontSize: '12px' }}>Detalle</div>
          <div class="serif" style={{ fontSize: '17px', fontWeight: 600, margin: '2px 0 8px' }}>{capital(diaCorto(celda.fecha))} · {CATEGORIA[celda.cat]}</div>
          <div class="fila" style={{ fontWeight: 600 }}><span>Total</span><Euros c={items.reduce((a, g) => a + g.importe, 0)} redondeo={p.redondeo} /></div>
        </div>
        <div style={{ flex: 1, minWidth: '240px' }} class="lista">
          {items.length ? items.map((g) => <FilaGasto key={g.id} g={g} p={p} />) : <div class="muted" style={{ padding: '8px 0' }}>Sin gastos</div>}
        </div>
        {sig !== null && (
          <div class="aviso" style={{ width: '220px' }}>
            Si no gastas más, la semana {s.week.index < s.month.weeks.length ? s.week.index + 1 : 1 + ' del mes siguiente'} empieza con <b><Euros c={sig} redondeo={p.redondeo} /></b>.
          </div>
        )}
      </div>
    </>
  );
}

function Mes(p: Props & { fecha: LocalDate; onSemana: (f: LocalDate) => void }) {
  const m = vistaMes(p.expenses, p.fecha, p.presupuesto);
  const max = maxCategoria(m.porCategoria);
  return (
    <>
      <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div class="fila"><span>④ Presupuesto</span><Euros c={m.presupuesto} redondeo={p.redondeo} /></div>
        <div class="fila"><span>Gastado hasta hoy</span><Euros c={m.gastado} redondeo={p.redondeo} /></div>
        <div class="fila quedan" style={{ fontWeight: 600 }}><span>Disponible</span><Euros c={m.disponible} redondeo={p.redondeo} /></div>
      </div>
      <div class="muted" style={{ fontSize: '12px' }}>Semana · gastado · monedero al empezar</div>
      <div class="tarjeta" style={{ padding: '0 12px' }}>
        <div class="lista">
          {m.semanas.map((w) => (
            <button type="button" class="item" key={w.index} onClick={() => p.onSemana(w.start)}>
              <span>S{w.index} · {rangoCorto(w.start, w.end)}</span>
              <span class="num">
                {w.start > p.hoy ? '–' : <><Euros c={w.spent} redondeo={p.redondeo} /> · <Euros c={w.wallet} redondeo={p.redondeo} /></>} ›
              </span>
            </button>
          ))}
        </div>
      </div>
      <div class="muted" style={{ fontSize: '12px' }}>Por categoría</div>
      {CATEGORIES.map((cat) => (
        <div key={cat}>
          <div class="fila" style={{ fontSize: '13px' }}>
            <span>{CATEGORIA[cat]}</span><b><Euros c={m.porCategoria[cat]} redondeo={p.redondeo} /></b>
          </div>
          <div class="barra" style={{ height: '10px', marginTop: '3px' }}>
            <div style={{ width: `${Math.round((m.porCategoria[cat] / max) * 100)}%`, background: catColor(cat) }} />
          </div>
        </div>
      ))}
      <div class="muted" style={{ fontSize: '12px' }}>Objetivos, calendario y notas del mes llegan en la iteración 3.</div>
    </>
  );
}
