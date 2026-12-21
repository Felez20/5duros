/**
 * Gráficos sencillos en SVG para el recuento anual (F7.1 a F7.3, F6.2).
 * Marcas finas con extremo redondeado, una sola escala, leyenda con nombre
 * (el color nunca va solo) y el valor exacto al pasar o tocar cada barra.
 */
import { useState } from 'preact/hooks';
import { formatEuros, type Cents } from '../core/money';
import type { Category } from '../core/month';
import { CATEGORIA, MESES } from './textos';

export interface Serie { nombre: string; color: string; valores: (Cents | null)[] }

const MES3 = MESES.map((m) => m.slice(0, 3));

/** Barras agrupadas por mes, con la misma escala para todas las series. */
export function BarrasMes({ series, titulo }: { series: Serie[]; titulo: string }) {
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(1, ...series.flatMap((s) => s.valores.map((v) => v ?? 0)));
  const W = 360, H = 150, base = 128, alto = 112, paso = W / 12;
  const ancho = Math.min(9, (paso - 8) / series.length);
  return (
    <figure class="grafico">
      <figcaption>{titulo}</figcaption>
      {series.length > 1 && (
        <div class="leyenda">
          {series.map((s) => <span key={s.nombre}><i style={{ background: s.color }} />{s.nombre}</span>)}
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={titulo} style={{ width: '100%', height: 'auto' }}>
        <line x1="0" x2={W} y1={base} y2={base} class="eje" />
        {MES3.map((m, i) => {
          const x0 = i * paso + (paso - ancho * series.length - 2 * (series.length - 1)) / 2;
          return (
            <g key={m} onMouseEnter={() => setSel(i)} onMouseLeave={() => setSel(null)} onClick={() => setSel(sel === i ? null : i)}>
              <rect x={i * paso} y="0" width={paso} height={H} fill="transparent" />
              {sel === i && <rect x={i * paso + 1} y="2" width={paso - 2} height={base - 2} class="foco" rx="4" />}
              {series.map((s, k) => {
                const v = s.valores[i] ?? 0;
                const h = v > 0 ? Math.max(2, (v / max) * alto) : 0;
                const x = x0 + k * (ancho + 2);
                return h > 0 ? <path key={s.nombre} d={barra(x, base, ancho, h)} fill={s.color} /> : null;
              })}
              <text x={i * paso + paso / 2} y={H - 6} class="etq-eje" text-anchor="middle">{m}</text>
            </g>
          );
        })}
      </svg>
      <div class="detalle-grafico" aria-live="polite">
        {sel === null ? <span class="muted">Toca un mes para ver las cifras.</span> : (
          <>
            <b>{MESES[sel][0].toUpperCase() + MESES[sel].slice(1)}</b>
            {series.map((s) => <span key={s.nombre}><i style={{ background: s.color }} />{s.nombre}: {s.valores[sel] === null ? '—' : formatEuros(s.valores[sel] as Cents)}</span>)}
          </>
        )}
      </div>
    </figure>
  );
}

/** Barra vertical con el extremo superior redondeado (4 px) y la base recta. */
function barra(x: number, base: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  const y = base - h;
  return `M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${base} Z`;
}

/** Círculo de 100 segmentos coloreados por categoría (recuento anual del método). */
export function Anillo100({ trozos }: { trozos: Record<Category, number> }) {
  const orden: Category[] = ['supervivencia', 'ocio', 'cultura', 'extras'];
  const colores: string[] = [];
  for (const c of orden) for (let i = 0; i < trozos[c]; i++) colores.push(`var(--c-${c})`);
  const R = 52, r = 34, C = 60;
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label="Reparto del gasto del año en 100 partes" style={{ width: '140px', height: '140px', flex: 'none' }}>
      {Array.from({ length: 100 }, (_, i) => {
        const a0 = ((i / 100) * 360 - 90) * (Math.PI / 180);
        const a1 = (((i + 1) / 100) * 360 - 90 - 0.9) * (Math.PI / 180);
        const p = (rad: number, a: number) => `${C + rad * Math.cos(a)},${C + rad * Math.sin(a)}`;
        return <path key={i} d={`M${p(R, a0)} A${R},${R} 0 0 1 ${p(R, a1)} L${p(r, a1)} A${r},${r} 0 0 0 ${p(r, a0)} Z`} fill={colores[i] ?? 'var(--borde)'} />;
      })}
    </svg>
  );
}

/** Barras horizontales por categoría con nombre, importe y porcentaje escritos. */
export function BarrasCategoria({ totales, porcentajes }: { totales: Record<Category, Cents>; porcentajes: Record<Category, string> }) {
  const orden: Category[] = ['supervivencia', 'ocio', 'cultura', 'extras'];
  const max = Math.max(1, ...orden.map((c) => totales[c]));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
      {orden.map((c) => (
        <div key={c}>
          <div class="fila" style={{ fontSize: '13px' }}>
            <span>{CATEGORIA[c]}</span>
            <span style={{ whiteSpace: 'nowrap' }}><b>{formatEuros(totales[c])}</b> <small class="muted">{porcentajes[c]}</small></span>
          </div>
          <div class="barra-cat"><div style={{ width: `${(totales[c] / max) * 100}%`, background: `var(--c-${c})` }} /></div>
        </div>
      ))}
    </div>
  );
}
