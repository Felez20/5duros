/**
 * Página de revisión de la iteración 1: no es la app, es un banco de pruebas
 * para que Miquel compruebe en su iPhone o iPad el calendario y los cálculos.
 */
import {
  formatDate,
  kakeboMonth,
  kakeboYear,
  todayInMadrid,
  weekOfDate,
} from '../core/calendar';
import { formatEuros, parseEuros, sum } from '../core/money';
import { computeBudget, computeMonthResult } from '../core/month';
import { categoryPercentages, hundredSlices } from '../core/year';
import { FIXED, INCOMES, MONTH, referenceExpenses } from '../../tests/fixtures';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];
const CATS = [
  ['supervivencia', 'Supervivencia'],
  ['ocio', 'Ocio y vicio'],
  ['cultura', 'Cultura'],
  ['extras', 'Extras'],
] as const;

const app = document.getElementById('app')!;
const e = (n: number) => Math.round(n * 100);

// ───────── Comprobaciones con las cifras de referencia ─────────
type Check = { id: string; text: string; got: string; want: string };
function checks(): Check[] {
  const bA = computeBudget({ incomes: INCOMES, fixedExpenses: FIXED, option: 'A' });
  const bB = computeBudget({ incomes: INCOMES, fixedExpenses: FIXED, option: 'B', plannedSaving: e(80) });
  const rA = computeMonthResult(MONTH, bA, referenceExpenses());
  const rB = computeMonthResult(MONTH, bB, referenceExpenses());
  const f = (c: number) => formatEuros(c);
  const slices = hundredSlices({ supervivencia: 1, ocio: 1, cultura: 1, extras: 0 });
  return [
    { id: 'CA-C1', text: '① ingresos', got: f(bA.income), want: '1.250,00 €' },
    { id: 'CA-C1', text: '② gastos fijos', got: f(bA.fixed), want: '577,00 €' },
    { id: 'CA-C2', text: '④ opción A', got: f(bA.available), want: '673,00 €' },
    { id: 'CA-C2', text: '④ opción B con ③ = 80 €', got: f(bB.available), want: '593,00 €' },
    { id: 'CA-C3', text: '⑤ por semanas', got: f(sum(rA.weeks.map((w) => w.spent))), want: '571,00 €' },
    { id: 'CA-C3', text: '⑤ por categorías', got: f(sum(Object.values(rA.byCategory))), want: '571,00 €' },
    { id: 'CA-C4', text: 'Saldo opción A', got: f(rA.balance), want: '102,00 €' },
    { id: 'CA-C4', text: 'Saldo opción B', got: f(rB.balance), want: '22,00 €' },
    { id: 'CA-C5', text: 'Monedero semana 2 (A)', got: f(rA.weeks[1].wallet), want: '461,00 €' },
    { id: 'CA-C6', text: '0,10 + 0,20', got: f(parseEuros('0,10') + parseEuros('0,20')), want: '0,30 €' },
    { id: 'CA-C6', text: 'Mil gastos de 0,01 €', got: f(sum(Array(1000).fill(1))), want: '10,00 €' },
    {
      id: 'CA-C7', text: '9.000 de 18.000 € en Supervivencia',
      got: categoryPercentages({ supervivencia: e(9000), ocio: e(4500), cultura: e(3000), extras: e(1500) }).supervivencia,
      want: '50,0 %',
    },
    { id: 'CA-C8', text: '100 porciones con 3 categorías iguales', got: String(Object.values(slices).reduce((a, b) => a + b)), want: '100' },
    { id: 'CA-P1', text: 'Enero de 2027', got: rango(2027, 1), want: '4/1/2027 – 31/1/2027 · 4 semanas' },
    { id: 'CA-P2', text: 'Marzo de 2027', got: rango(2027, 3), want: '1/3/2027 – 4/4/2027 · 5 semanas' },
    { id: 'CA-P3', text: 'Año 2027', got: `${formatDate(kakeboYear(2027).start)} – ${formatDate(kakeboYear(2027).end)}`, want: '4/1/2027 – 2/1/2028' },
    { id: 'CA-P4', text: 'Inicio de enero de 2026', got: formatDate(kakeboMonth(2026, 1).start), want: '5/1/2026' },
    { id: 'CA-P5', text: 'Viernes 1/1/2027 pertenece a', got: semanaTexto('2027-01-01'), want: 'diciembre de 2026, semana 4' },
  ];
}

function rango(y: number, m: number): string {
  const k = kakeboMonth(y, m);
  return `${formatDate(k.start)} – ${formatDate(k.end)} · ${k.weeks.length} semanas`;
}

function semanaTexto(date: string): string {
  const { month, week } = weekOfDate(date);
  return `${MESES[month.month - 1]} de ${month.year}, semana ${week.index}`;
}

function renderChecks(): string {
  const list = checks();
  const okCount = list.filter((c) => c.got === c.want).length;
  const allOk = okCount === list.length;
  const rows = list
    .map((c) => {
      const ok = c.got === c.want;
      return `<tr><td>${c.id}</td><td>${c.text}</td><td class="num">${c.got}</td><td class="${ok ? 'ok' : 'mal'}">${ok ? '✓' : `✗ esperado ${c.want}`}</td></tr>`;
    })
    .join('');
  return `
    <section class="card">
      <h2>Comprobaciones automáticas</h2>
      <div class="resumen"><span class="gran ${allOk ? 'ok' : 'mal'}">${okCount} / ${list.length}</span>
      <span>${allOk ? 'Todas las cifras coinciden con las del método.' : 'Hay cifras que no coinciden.'}</span></div>
      <details><summary>Ver el detalle</summary>
      <table><thead><tr><th>Criterio</th><th>Qué se calcula</th><th class="num">Resultado</th><th></th></tr></thead><tbody>${rows}</tbody></table>
      </details>
    </section>`;
}

// ───────── Mes de referencia ─────────
type Opt = 'A' | 'B' | 'C';
function renderReference(option: Opt): string {
  const b = computeBudget({
    incomes: INCOMES,
    fixedExpenses: FIXED,
    option,
    plannedSaving: option === 'B' ? e(80) : undefined,
    weeklyPlan: option === 'C' ? e(100) : undefined,
    weeks: MONTH.weeks.length,
  });
  const r = computeMonthResult(MONTH, b, referenceExpenses());
  const weeks = r.weeks
    .map((w) => `<tr><td>Semana ${w.index}<br><span class="nota">${formatDate(w.start)} – ${formatDate(w.end)}</span></td>
      <td class="num">${formatEuros(w.wallet)}</td><td class="num">${formatEuros(w.spent)}</td><td class="num">${formatEuros(w.remaining)}</td></tr>`)
    .join('');
  const cats = CATS.map(([k, n]) => `<tr><td><span class="cat" style="background:var(--${k})"></span>${n}</td><td class="num">${formatEuros(r.byCategory[k])}</td></tr>`).join('');
  return `
    <h2>Mes de ejemplo (marzo de 2027)</h2>
    <label for="opt">Opción del mes</label>
    <select id="opt"><option value="A"${option === 'A' ? ' selected' : ''}>A · ahorrar lo que sobre</option>
    <option value="B"${option === 'B' ? ' selected' : ''}>B · ahorrar 80 € al empezar</option>
    <option value="C"${option === 'C' ? ' selected' : ''}>C · prever 100 € por semana</option></select>
    <table style="margin-top:12px"><tbody>
      <tr><td>① Ingresos</td><td class="num">${formatEuros(b.income)}</td></tr>
      <tr><td>② Gastos fijos</td><td class="num">${formatEuros(b.fixed)}</td></tr>
      ${option !== 'A' ? `<tr><td>③ ${option === 'C' ? 'Ahorro previsto (100 € × 5 semanas)' : 'Ahorro previo'}</td><td class="num">${formatEuros(b.plannedSaving)}</td></tr>` : ''}
      <tr><td><strong>④ Disponible</strong></td><td class="num"><strong>${formatEuros(b.available)}</strong></td></tr>
    </tbody></table>
    <table style="margin-top:12px"><thead><tr><th>Semana</th><th class="num">Monedero</th><th class="num">Gastado</th><th class="num">Queda</th></tr></thead><tbody>${weeks}</tbody></table>
    <table style="margin-top:12px"><tbody>${cats}
      <tr><td><strong>⑤ Gastado en el mes</strong></td><td class="num"><strong>${formatEuros(r.spent)}</strong></td></tr>
      <tr><td><strong>Saldo final</strong></td><td class="num cifra" style="margin:0">${formatEuros(r.balance)}</td></tr>
    </tbody></table>`;
}

// ───────── Calendario ─────────
function renderCalendar(year: number, date: string): string {
  const y = kakeboYear(year);
  const rows = MESES.map((n, i) => {
    const k = kakeboMonth(year, i + 1);
    return `<tr><td>${n}</td><td>${formatDate(k.start)}</td><td>${formatDate(k.end)}</td><td class="num">${k.weeks.length}</td></tr>`;
  }).join('');
  let found = '';
  try {
    found = date ? `<p class="cifra" style="font-size:1.2rem">${semanaTexto(date)}</p>` : '';
  } catch {
    found = '<p class="mal">Fecha no válida</p>';
  }
  return `
    <h2>Calendario Kakebo</h2>
    <div class="fila">
      <div><label for="anio">Año</label><select id="anio">${[2026, 2027, 2028, 2029, 2030].map((a) => `<option${a === year ? ' selected' : ''}>${a}</option>`).join('')}</select></div>
      <div><label for="fecha">¿A qué semana pertenece…?</label><input id="fecha" type="date" value="${date}"></div>
    </div>
    ${found}
    <p class="nota">Año ${year}: del ${formatDate(y.start)} al ${formatDate(y.end)}, ${y.weeks} semanas.</p>
    <table><thead><tr><th>Mes</th><th>Empieza</th><th>Termina</th><th class="num">Semanas</th></tr></thead><tbody>${rows}</tbody></table>`;
}

// ───────── Calculadora de inicio de mes ─────────
function renderCalculator(): string {
  return `
    <h2>Prueba tú: inicio de mes</h2>
    <p class="nota">Escribe importes separados por «;». Acepta céntimos: 1.050,25; 200</p>
    <label for="ing">① Ingresos</label><input id="ing" inputmode="decimal" value="1.050; 200">
    <label for="fij">② Gastos fijos</label><input id="fij" inputmode="decimal" value="280; 25; 20; 50; 13; 40; 9; 80; 20; 40">
    <div class="fila">
      <div><label for="copt">Opción</label><select id="copt"><option>A</option><option>B</option><option>C</option></select></div>
      <div><label for="aho">③ Ahorro previo (B)</label><input id="aho" inputmode="decimal" value="80"></div>
    </div>
    <div class="fila">
      <div><label for="sem">Gasto previsto por semana (C)</label><input id="sem" inputmode="decimal" value="100"></div>
      <div><label for="nsem">Semanas del mes (C)</label><select id="nsem"><option>4</option><option selected>5</option></select></div>
    </div>
    <label for="arr">Arrastre del mes anterior (negativo si es déficit)</label><input id="arr" inputmode="decimal" value="0">
    <div id="calc-out" class="cifra"></div>`;
}

function updateCalculator(): void {
  const val = (id: string) => (document.getElementById(id) as HTMLInputElement).value;
  const list = (s: string) => s.split(';').map((x) => x.trim()).filter(Boolean).map(parseEuros);
  const out = document.getElementById('calc-out')!;
  try {
    const option = val('copt') as Opt;
    const b = computeBudget({
      incomes: list(val('ing')),
      fixedExpenses: list(val('fij')),
      option,
      plannedSaving: option === 'B' ? parseEuros(val('aho') || '0') : undefined,
      carryover: parseEuros(val('arr') || '0'),
      weeklyPlan: option === 'C' ? parseEuros(val('sem') || '0') : undefined,
      weeks: Number(val('nsem')),
    });
    out.className = 'cifra';
    out.innerHTML = `④ = ${formatEuros(b.available)}<div class="nota">① ${formatEuros(b.income)} · ② ${formatEuros(b.fixed)}${option !== 'A' ? ` · ③ ${formatEuros(b.plannedSaving)}` : ''}</div>`;
  } catch (err) {
    out.className = 'mal';
    out.textContent = (err as Error).message;
  }
}

// ───────── Montaje ─────────
let option: Opt = 'A';
let year = 2027;
let date = todayInMadrid();

app.innerHTML = `
  <h1><span class="sello">五</span>Duros</h1>
  <p class="sub">Iteración 1 · núcleo de cálculo y calendario. No es la app todavía: es la prueba de que las cuentas salen exactas.</p>
  <div class="grid">
    ${renderChecks()}
    <div class="grid dos">
      <section class="card" id="ref"></section>
      <section class="card" id="cal"></section>
    </div>
    <section class="card">${renderCalculator()}</section>
  </div>`;

function drawRef() {
  const el = document.getElementById('ref')!;
  el.innerHTML = renderReference(option);
  el.querySelector('#opt')!.addEventListener('change', (ev) => {
    option = (ev.target as HTMLSelectElement).value as Opt;
    drawRef();
  });
}
function drawCal() {
  const el = document.getElementById('cal')!;
  el.innerHTML = renderCalendar(year, date);
  el.querySelector('#anio')!.addEventListener('change', (ev) => {
    year = Number((ev.target as HTMLSelectElement).value);
    drawCal();
  });
  el.querySelector('#fecha')!.addEventListener('change', (ev) => {
    date = (ev.target as HTMLInputElement).value;
    drawCal();
  });
}
drawRef();
drawCal();
for (const id of ['ing', 'fij', 'copt', 'aho', 'arr', 'sem', 'nsem']) {
  document.getElementById(id)!.addEventListener('input', updateCalculator);
}
updateCalculator();
