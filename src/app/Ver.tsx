/**
 * Ver (F3.2, F3.4, F3.5, D4): día, semana y mes con el monedero.
 * iPhone: barras por categoría y lista de días. iPad y ordenador: cuadrícula
 * días × categorías con el detalle de la celda elegida debajo.
 */
import { inicialAutor, nombreAutor } from '../data/kakebos';
import { useState } from 'preact/hooks';
import { addDays, kakeboMonth, weekOfDate, type LocalDate } from '../core/calendar';
import { PlanAnio } from './Anio';
import { CATEGORIES, type Category } from '../core/month';
import { formatEuros } from '../core/money';
import type { Concepto, Gasto } from '../data/db';
import { CATEGORIA, DIAS_CORTOS, MESES, capital, diaCorto, rangoCorto } from './textos';
import { Euros, Marca, catColor } from './piezas';
import { estimadoSemana, maxCategoria, vistaSemana, type PresuFn } from './vista';
import type { Repo } from '../data/repo';
import type { Datos } from '../data/cuentas';
import { MesPanel } from './Mes';
import type { Expense } from '../core/month';

type Periodo = 'dia' | 'semana' | 'mes' | 'anio';

export interface Props {
  gastos: Gasto[];
  expenses: Expense[];
  conceptos: Map<string, Concepto>;
  hoy: LocalDate;
  presupuesto: PresuFn;
  redondeo: boolean;
  ancha: boolean;
  onEditar: (g: Gasto) => void;
  repo: Repo;
  datos: Datos;
  modoPrueba: boolean;
  conceptosLista: Concepto[];
}

export function Ver(p: Props) {
  const [periodo, setPeriodo] = useState<Periodo>('semana');
  const [fecha, setFecha] = useState<LocalDate>(p.hoy);

  const mover = (dir: -1 | 1) => {
    if (periodo === 'dia') setFecha(addDays(fecha, dir));
    else if (periodo === 'semana') setFecha(addDays(fecha, 7 * dir));
    else if (periodo === 'mes') {
      const { month } = weekOfDate(fecha);
      setFecha(dir < 0 ? addDays(month.start, -1) : addDays(month.end, 1));
    } else {
      const y = weekOfDate(fecha).month.year + dir;
      setFecha(kakeboMonth(y, 1).start);
    }
  };
  const { month, week } = weekOfDate(fecha);
  const titulo =
    periodo === 'dia'
      ? capital(diaCorto(fecha)) + (fecha === p.hoy ? ' (hoy)' : '')
      : periodo === 'semana'
        ? `Semana ${week.index} · ${rangoCorto(week.start, week.end)}`
        : periodo === 'mes' ? `${capital(MESES[month.month - 1])} ${month.year}` : `Año ${month.year}`;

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
        <div class="seg" role="group" aria-label="Periodo" style={{ minWidth: p.ancha ? '340px' : '100%' }}>
          {(['dia', 'semana', 'mes', 'anio'] as Periodo[]).map((k) => (
            <button type="button" key={k} aria-pressed={periodo === k} onClick={() => setPeriodo(k)}>
              {k === 'dia' ? 'Día' : k === 'semana' ? 'Semana' : k === 'mes' ? 'Mes' : 'Año'}
            </button>
          ))}
        </div>
      </div>
      {periodo === 'dia' && <Dia {...p} fecha={fecha} />}
      {periodo === 'semana' && (p.ancha ? <SemanaAncha {...p} fecha={fecha} /> : <SemanaMovil {...p} fecha={fecha} />)}
      {periodo === 'anio' && <PlanAnio repo={p.repo} datos={p.datos} year={month.year} redondeo={p.redondeo} ancha={p.ancha}
        onMes={(m) => { setFecha(kakeboMonth(month.year, m).start); setPeriodo('mes'); }} />}
      {periodo === 'mes' && <MesPanel {...p} fecha={fecha} onSemana={(f) => { setFecha(f); setPeriodo('semana'); }} />}
    </div>
  );
}

function MonederoCaja({ p, fecha, grande }: { p: Props; fecha: LocalDate; grande?: boolean }) {
  const s = vistaSemana(p.expenses, fecha, p.presupuesto);
  const m = s.monedero;
  const pct = m.inicio && m.inicio > 0 ? Math.min(100, Math.round((m.gastado / m.inicio) * 100)) : 0;
  return (
    <div class="monedero-caja" style={{ textAlign: grande ? 'center' : 'left' }}>
      <div class="muted" style={{ fontSize: '12px' }}>Monedero de la semana {s.week.index}</div>
      {m.quedan === null ? (
        <>
          <div class="cifra" style={{ fontSize: '26px' }}>Gastado <Euros c={m.gastado} redondeo={p.redondeo} /></div>
          <div class="muted" style={{ fontSize: '12px' }}>Presupuesto del mes pendiente: prepáralo en Ver › Mes.</div>
        </>
      ) : (
        <>
          <div class="cifra quedan" style={{ fontSize: grande ? '32px' : '26px' }}>Quedan <Euros c={m.quedan} redondeo={p.redondeo} /></div>
          <div class="muted" style={{ fontSize: '12px' }}>Gastado <Euros c={m.gastado} redondeo={p.redondeo} /> de <Euros c={m.inicio} redondeo={p.redondeo} /></div>
          <div class="pie-barra"><div class="barra" role="img" aria-label={`${pct} % gastado`}><div style={{ width: `${pct}%` }} /></div></div>
        </>
      )}
    </div>
  );
}

function FilaGasto({ g, p }: { g: Gasto; p: Props }) {
  const c = p.conceptos.get(g.concepto_id);
  const autor = inicialAutor(g.autor);
  return (
    <button type="button" class="gasto-fila" onClick={() => p.onEditar(g)}
      aria-label={`${c?.nombre ?? ''}, ${CATEGORIA[g.categoria]}, ${formatEuros(g.importe)}${autor ? `, apuntado por ${nombreAutor(g.autor)}` : ''}. Editar`}>
      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Marca cat={g.categoria} />
        <span>{c?.nombre ?? '—'}{autor && <span class="autor" title={`Lo apuntó ${nombreAutor(g.autor)}`}>{autor}</span>}{g.descripcion && <span class="desc">{g.descripcion}</span>}</span>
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
  const [celda, setCelda] = useState<{ cat: Category; fecha: LocalDate }>({ cat: 'supervivencia', fecha: p.hoy >= s.week.start && p.hoy <= s.week.end ? p.hoy : s.week.start });
  const items = p.gastos.filter((g) => g.fecha === celda.fecha && g.categoria === celda.cat);
  const total = s.porDia.reduce((a, d) => a + d.total, 0);
  const sig = s.monedero.quedan;
  const estimado = s.monedero.inicio === null ? null : estimadoSemana(s.monedero.inicio, s.week.index, s.month.weeks.length);
  const pasado = estimado !== null && total > Math.max(0, estimado);
  const pctEst = estimado === null ? 0 : pasado ? 100 : estimado > 0 ? Math.round((total / estimado) * 100) : 0;
  return (
    <>
      <div class="resumen3">
        <div class="tarjeta"><MonederoCaja p={p} fecha={p.fecha} /></div>
        <div class="tarjeta">
          <div class="muted" style={{ fontSize: '12px' }}>Gastado esta semana</div>
          <div class="cifra"><Euros c={total} redondeo={p.redondeo} /></div>
          {estimado !== null && (
            <div class="pie-barra">
              <div class={`barra${pasado ? ' pasada' : ''}`} role="img"
                aria-label={pasado ? 'Te has pasado del estimado de la semana' : `${pctEst} % del estimado de la semana`}>
                <div style={{ width: `${pctEst}%` }} />
              </div>
            </div>
          )}
        </div>
        <div class="tarjeta">
          <div class="muted" style={{ fontSize: '12px' }}>{`Disponible al empezar la semana ${s.week.index}`}</div>
          {s.monedero.inicio === null
            ? <div class="cifra">Presupuesto pendiente</div>
            : <div class="cifra"><Euros c={s.monedero.inicio} redondeo={p.redondeo} /></div>}
          {estimado !== null && (
            <div class="muted" style={{ fontSize: '12px' }}>Estimado para gastar esta semana: <Euros c={estimado} redondeo={p.redondeo} /></div>
          )}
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

