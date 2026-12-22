/**
 * Informes: recuento anual con gráficos y cuestionario final (F7.1 a F7.5),
 * conceptos vigilados (F6), historial y exportación (F9.5).
 */
import { useState } from 'preact/hooks';
import { kakeboMonth, weekOfDate, yearOfDate, type LocalDate } from '../core/calendar';
import { formatEuros, sum, type Cents } from '../core/money';
import { CATEGORIES } from '../core/month';
import { categoryPercentages, hundredSlices } from '../core/year';
import { ahorroAnual, categoriasDelAnio, cierreDe, conceptoPorMes, resumenAnual, saldoHucha, type Datos } from '../data/cuentas';
import type { Concepto, Gasto } from '../data/db';
import { useLive, type Repo } from '../data/repo';
import { Anillo100, BarrasCategoria, BarrasMes } from './graficos';
import { entregarPdf, pdfAnual } from './pdf';
import { Euros, Ventana } from './piezas';
import { AMBITO, CATEGORIA, MESES, capital, rangoCorto } from './textos';

type Seccion = 'anio' | 'vigilados' | 'historial' | 'exportar';

export function Informes({ repo, datos, conceptos, gastos, hoy, redondeo, ancha }: {
  repo: Repo; datos: Datos; conceptos: Concepto[]; gastos: Gasto[]; hoy: LocalDate; redondeo: boolean; ancha: boolean;
}) {
  const [sec, setSec] = useState<Seccion>('anio');
  const [year, setYear] = useState(yearOfDate(hoy));
  return (
    <div class="col">
      <div class="fila no-imprimir" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button type="button" class="chip-btn" aria-label="Año anterior" onClick={() => setYear(year - 1)}>‹</button>
          <h1 class="titulo" style={{ margin: '0 6px', fontSize: ancha ? '26px' : '19px' }}>Informes {year}</h1>
          <button type="button" class="chip-btn" aria-label="Año siguiente" onClick={() => setYear(year + 1)}>›</button>
        </div>
        <div class="seg" role="group" aria-label="Sección" style={{ minWidth: ancha ? '400px' : '100%' }}>
          {([['anio', 'Año'], ['vigilados', 'Vigilados'], ['historial', 'Historial'], ['exportar', 'Exportar']] as const).map(([k, n]) => (
            <button type="button" key={k} aria-pressed={sec === k} onClick={() => setSec(k)}>{n}</button>
          ))}
        </div>
      </div>
      <h1 class="titulo solo-imprimir">五Duros · Recuento de {year}</h1>
      {sec === 'anio' && <Recuento repo={repo} datos={datos} year={year} redondeo={redondeo} ancha={ancha} />}
      {sec === 'vigilados' && <Vigilados repo={repo} datos={datos} conceptos={conceptos} year={year} hoy={hoy} redondeo={redondeo} />}
      {sec === 'historial' && <Historial repo={repo} datos={datos} year={year} redondeo={redondeo} />}
      {sec === 'exportar' && <Exportar key={year} repo={repo} datos={datos} conceptos={conceptos} gastos={gastos} year={year} />}
    </div>
  );
}

function Recuento({ repo, datos, year, redondeo, ancha }: { repo: Repo; datos: Datos; year: number; redondeo: boolean; ancha: boolean }) {
  const filas = resumenAnual(datos, year);
  const cats = categoriasDelAnio(datos, year);
  const totalGasto = sum(CATEGORIES.map((c) => cats[c]));
  const ahorro = ahorroAnual(datos, year);
  const cerrados = filas.filter((f) => f.estado === 'cerrado').length;
  const azul = 'var(--c-supervivencia)', naranja = 'var(--c-ocio)';
  return (
    <>
      <div class="resumen3">
        <div class="tarjeta pad"><div class="muted" style={{ fontSize: '12px' }}>Ahorro acumulado</div><div class="cifra quedan" style={{ fontSize: '24px' }}><Euros c={ahorro} redondeo={redondeo} /></div><small class="muted">{cerrados} de 12 meses cerrados</small></div>
        <div class="tarjeta pad"><div class="muted" style={{ fontSize: '12px' }}>Hucha</div><div class="cifra" style={{ fontSize: '24px' }}><Euros c={saldoHucha(datos)} redondeo={redondeo} /></div><small class="muted">Saldo de hoy</small></div>
        <div class="tarjeta pad"><div class="muted" style={{ fontSize: '12px' }}>Gasto del año</div><div class="cifra" style={{ fontSize: '24px' }}><Euros c={totalGasto} redondeo={redondeo} /></div><small class="muted">Suma de las cuatro categorías</small></div>
      </div>
      <div class={ancha ? 'resumen3' : 'col'} style={ancha ? { gridTemplateColumns: '1fr 1fr' } : undefined}>
        <div class="tarjeta pad"><BarrasMes titulo="① Ingresos y ② gastos fijos" series={[
          { nombre: '① Ingresos', color: azul, valores: filas.map((f) => f.income) },
          { nombre: '② Gastos fijos', color: naranja, valores: filas.map((f) => f.fixed) },
        ]} /></div>
        <div class="tarjeta pad"><BarrasMes titulo="④ Disponible y ⑤ gastado" series={[
          { nombre: '④ Disponible', color: azul, valores: filas.map((f) => f.available) },
          { nombre: '⑤ Gastado', color: naranja, valores: filas.map((f) => f.spent || null) },
        ]} /></div>
      </div>
      <div class="tarjeta pad">
        <h2 class="titulo" style={{ fontSize: '16px', marginTop: 0 }}>Gasto por categoría</h2>
        {totalGasto === 0 ? <div class="muted">Aún no hay gastos este año.</div> : (
          <div style={{ display: 'flex', gap: '18px', alignItems: 'center', flexWrap: 'wrap' }}>
            <Anillo100 trozos={hundredSlices(cats)} />
            <BarrasCategoria totales={cats} porcentajes={categoryPercentages(cats)} />
          </div>
        )}
      </div>
      <div class="tarjeta pad" style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Tabla del año">
        <h2 class="titulo" style={{ fontSize: '16px', marginTop: 0 }}>Tabla del año</h2>
        <table class="anual">
          <thead><tr><th>Mes</th><th aria-label="Ingresos">①</th><th aria-label="Gastos fijos">②</th><th aria-label="Disponible">④</th><th aria-label="Gastado">⑤</th><th>Ahorro</th></tr></thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id}>
                <td>{capital(MESES[f.month - 1]).slice(0, ancha ? 20 : 3)}</td>
                {[f.income, f.fixed, f.available, f.spent || null, f.ahorro].map((v, i) => <td key={i}>{v === null ? <span class="muted">—</span> : <Euros c={v} redondeo={redondeo} />}</td>)}
              </tr>
            ))}
            <tr style={{ fontWeight: 600 }}>
              <td>Total</td>
              {(['income', 'fixed', 'available', 'spent', 'ahorro'] as const).map((k) => <td key={k}><Euros c={sum(filas.map((f) => f[k] ?? 0))} redondeo={redondeo} /></td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <Cuestionario repo={repo} datos={datos} year={year} />
    </>
  );
}

const PREGUNTAS_OPCION = [
  ['ahorro', '¿Has ahorrado lo que te propusiste?'],
  ['metas', '¿Has alcanzado tus metas del año?'],
  ['calma', '¿Vives tu dinero con más tranquilidad que hace un año?'],
] as const;
const PREGUNTAS_ABIERTAS = [
  ['sorpresa', '¿Qué gasto te ha sorprendido más?'],
  ['mantener', '¿Qué costumbre quieres mantener?'],
  ['cambiar', '¿Qué harás distinto el año que viene?'],
] as const;

function Cuestionario({ repo, datos, year }: { repo: Repo; datos: Datos; year: number }) {
  const anio = useLive(() => repo.db.anios.get(String(year)), [year]);
  const metas = (useLive(() => repo.db.metas.where('anio').equals(year).toArray(), [year]) ?? []).filter((m) => !m.borrado);
  const [resp, setResp] = useState<Record<string, string> | null>(null);
  const r = resp ?? anio?.cuestionario.respuestas ?? {};
  const set = (k: string, v: string) => setResp({ ...r, [k]: v });
  const filas = resumenAnual(datos, year);
  const cats = categoriasDelAnio(datos, year);
  const top = [...CATEGORIES].sort((a, b) => cats[b] - cats[a])[0];
  const mesMax = [...filas].sort((a, b) => b.spent - a.spent)[0];
  const terminado = anio?.cuestionario.terminado;
  return (
    <div class="tarjeta pad no-imprimir-vacio" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <h2 class="titulo" style={{ fontSize: '16px', margin: 0 }}>Cuestionario final del año</h2>
      <div class="aviso" style={{ fontSize: '13px' }}>
        Datos de apoyo: ahorro acumulado {formatEuros(ahorroAnual(datos, year))}; metas cumplidas {metas.filter((m) => m.hecha).length} de {metas.length};
        {cats[top] > 0 && <> la categoría con más gasto fue {CATEGORIA[top]}; el mes con más gasto, {MESES[mesMax.month - 1]} ({formatEuros(mesMax.spent)})</>}.
      </div>
      {PREGUNTAS_OPCION.map(([k, q]) => (
        <div key={k}>
          <b style={{ fontSize: '14px' }}>{q}</b>
          <div class="seg" style={{ marginTop: '4px' }}>
            {[['si', 'Sí'], ['casi', 'En parte'], ['no', 'No']].map(([v, n]) => (
              <button type="button" key={v} aria-pressed={r[k] === v} onClick={() => set(k, v)}>{n}</button>
            ))}
          </div>
        </div>
      ))}
      {PREGUNTAS_ABIERTAS.map(([k, q]) => (
        <label key={k} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <b style={{ fontSize: '14px' }}>{q}</b>
          <textarea class="campo" rows={2} value={r[k] ?? ''} onInput={(e) => set(k, (e.target as HTMLTextAreaElement).value)} />
        </label>
      ))}
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
        <button type="button" class="btn sec no-imprimir" disabled={!resp} onClick={async () => { await repo.guardarCuestionario(year, r, false); setResp(null); }}>Guardar</button>
        <button type="button" class="btn no-imprimir" onClick={async () => { await repo.guardarCuestionario(year, r, true); setResp(null); }}>{terminado ? 'Guardar cambios' : 'Terminar el año'}</button>
        {terminado && <small class="muted">Terminado el {new Date(terminado).toLocaleDateString('es-ES')}</small>}
      </div>
    </div>
  );
}

function Vigilados({ repo, datos, conceptos, year, hoy, redondeo }: { repo: Repo; datos: Datos; conceptos: Concepto[]; year: number; hoy: LocalDate; redondeo: boolean }) {
  const [elegir, setElegir] = useState(false);
  const vig = conceptos.filter((c) => c.vigilado && !c.borrado && c.ambito !== 'fijo');
  const actual = weekOfDate(hoy).month;
  return (
    <>
      <div class="tarjeta pad" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
        <span class="muted" style={{ fontSize: '13px' }}>Sigue de cerca un gasto concreto. Es solo una vista: no cambia ningún total.</span>
        <button type="button" class="btn sec" onClick={() => setElegir(true)}>Elegir conceptos</button>
      </div>
      {vig.length === 0 && <div class="tarjeta pad muted">Aún no vigilas ningún concepto.</div>}
      {vig.map((c) => {
        const meses = conceptoPorMes(datos, year, c.nombre);
        const total = sum(meses);
        const conGasto = meses.filter((v) => v > 0).length;
        const semanas = actual.year === year ? kakeboMonth(actual.year, actual.month).weeks.map((w) => ({
          w, v: sum(datos.expenses.filter((e) => e.concept === c.nombre && e.date >= w.start && e.date <= w.end).map((e) => e.amount)),
        })) : [];
        return (
          <div class="tarjeta pad" key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div class="fila"><b class="serif" style={{ fontSize: '16px' }}>{c.nombre}</b><small class="muted">{CATEGORIA[c.ambito as keyof typeof CATEGORIA]}</small></div>
            <div class="fila"><span>Total del año</span><b><Euros c={total} redondeo={redondeo} /></b></div>
            <div class="fila"><span>Media de los meses con gasto</span><span><Euros c={conGasto ? Math.round(total / conGasto) : 0} redondeo={redondeo} /></span></div>
            <BarrasMes titulo="Por meses" series={[{ nombre: c.nombre, color: `var(--c-${c.ambito})`, valores: meses.map((v) => v || null) }]} />
            {semanas.length > 0 && (
              <div class="lista">
                {semanas.map(({ w, v }) => <div class="item" key={w.index}><span>S{w.index} · {rangoCorto(w.start, w.end)}</span><Euros c={v} redondeo={redondeo} /></div>)}
              </div>
            )}
          </div>
        );
      })}
      {elegir && (
        <Ventana titulo="Conceptos vigilados" onCerrar={() => setElegir(false)}>
          {CATEGORIES.map((cat) => (
            <div key={cat}>
              <b style={{ fontSize: '13px' }}>{AMBITO[cat]}</b>
              <div class="lista">
                {conceptos.filter((c) => c.ambito === cat && !c.borrado && !c.oculto).map((c) => (
                  <label class="item" key={c.id}>
                    <span>{c.nombre}</span>
                    <input type="checkbox" checked={c.vigilado} style={{ width: '22px', height: '22px' }} onChange={(e) => repo.vigilarConcepto(c.id, (e.target as HTMLInputElement).checked)} />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </Ventana>
      )}
    </>
  );
}

function Historial({ repo, datos, year, redondeo }: { repo: Repo; datos: Datos; year: number; redondeo: boolean }) {
  const anio = useLive(() => repo.db.anios.get(String(year)), [year]);
  const cerrados = datos.meses.filter((m) => m.year === year && m.estado === 'cerrado').sort((a, b) => b.month - a.month);
  return (
    <>
      {anio?.cuestionario.terminado && <div class="tarjeta pad">Año {year} terminado el {new Date(anio.cuestionario.terminado).toLocaleDateString('es-ES')}.</div>}
      {cerrados.length === 0 && <div class="tarjeta pad muted">Aún no hay meses cerrados en {year}.</div>}
      {cerrados.map((m) => {
        const c = cierreDe(datos, m.id);
        if (!c || !c.foto) return null;
        const foto = c.foto;
        const pct = categoryPercentages(foto.categorias);
        return (
          <div class="tarjeta pad" key={m.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div class="fila"><b class="serif" style={{ fontSize: '16px' }}>{capital(MESES[m.month - 1])} 🔒</b><small class="muted">Opción {foto.opcion}</small></div>
            <div class="fila"><span>④ Disponible · ⑤ Gastado</span><span><Euros c={foto.disponible} redondeo={redondeo} /> · <Euros c={foto.gastado} redondeo={redondeo} /></span></div>
            <div class="fila"><span>Saldo final</span><Euros c={c.saldo} redondeo={redondeo} /></div>
            <div class="fila quedan" style={{ fontWeight: 600 }}><span>Ahorro del mes</span><Euros c={foto.ahorroMes} redondeo={redondeo} /></div>
            <div class="muted" style={{ fontSize: '12px' }}>{CATEGORIES.map((k) => `${CATEGORIA[k]} ${pct[k]}`).join(' · ')}</div>
            {c.reflexion && <div style={{ fontSize: '13px' }}>«{c.reflexion}»</div>}
          </div>
        );
      })}
    </>
  );
}

// ───── Exportar (F9.5) ─────

const euroCsv = (c: Cents) => (c / 100).toFixed(2).replace('.', ',');
const celda = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

function descargar(nombre: string, filas: string[][]) {
  // Punto y coma y coma decimal: así lo abre bien Excel en español. BOM para los acentos.
  const texto = '\uFEFF' + filas.map((f) => f.map(celda).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

function Exportar({ repo, datos, conceptos, gastos, year }: { repo: Repo; datos: Datos; conceptos: Concepto[]; gastos: Gasto[]; year: number }) {
  const [pdf, setPdf] = useState<File | null>(null);
  const [preparando, setPreparando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prepararPdf = async () => {
    setPreparando(true); setError(null);
    try {
      const anio = await repo.db.anios.get(String(year));
      const metas = (await repo.db.metas.where('anio').equals(year).toArray()).filter((m) => !m.borrado);
      setPdf(await pdfAnual(datos, year, anio, metas, [...PREGUNTAS_OPCION, ...PREGUNTAS_ABIERTAS].map(([k, q]) => ({ k, q }))));
    } catch { setError('No se ha podido crear el PDF.'); }
    setPreparando(false);
  };
  const nombre = new Map(conceptos.map((c) => [c.id, c.nombre]));
  const gastosCsv = () => descargar(`5duros-gastos-${year}.csv`, [
    ['Fecha', 'Mes Kakebo', 'Categoría', 'Concepto', 'Descripción', 'Importe (€)'],
    ...gastos.filter((g) => yearOfDate(g.fecha) === year).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((g) => {
      const m = weekOfDate(g.fecha).month;
      return [g.fecha, MESES[m.month - 1], CATEGORIA[g.categoria], nombre.get(g.concepto_id) ?? '', g.descripcion, euroCsv(g.importe)];
    }),
  ]);
  const mesesCsv = () => descargar(`5duros-meses-${year}.csv`, [
    ['Mes', 'Estado', '① Ingresos', '② Gastos fijos', '④ Disponible', '⑤ Gastado', 'Ahorro'],
    ...resumenAnual(datos, year).map((f) => [MESES[f.month - 1], f.estado.replace('_', ' '), ...[f.income, f.fixed, f.available, f.spent, f.ahorro].map((v) => (v === null ? '' : euroCsv(v)))]),
  ]);
  return (
    <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div class="muted" style={{ fontSize: '13px' }}>Ficheros CSV que se abren con Excel, Numbers o Google Sheets, y el recuento del año en PDF para guardarlo en Archivos o enviarlo.</div>
      <button type="button" class="btn sec" onClick={gastosCsv}>Gastos de {year} (CSV)</button>
      <button type="button" class="btn sec" onClick={mesesCsv}>Resumen de los meses de {year} (CSV)</button>
      {pdf ? (
        <button type="button" class="btn" onClick={() => entregarPdf(pdf)}>Guardar o compartir el PDF</button>
      ) : (
        <button type="button" class="btn sec" disabled={preparando} onClick={prepararPdf}>{preparando ? 'Creando el PDF…' : 'Recuento del año en PDF'}</button>
      )}
      {error && <div class="aviso" role="alert">{error}</div>}
      <div class="muted" style={{ fontSize: '12px' }}>La copia completa de todos tus datos está en Ajustes › Copia de tus datos.</div>
    </div>
  );
}
