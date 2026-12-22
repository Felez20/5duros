import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { formatEuros, type Cents } from '../core/money';
import { CATEGORIES, type Category } from '../core/month';
import type { Concepto } from '../data/db';
import { CATEGORIA } from './textos';

export const catColor = (c: Category) => `var(--c-${c})`;

export function Logo({ size }: { size?: number }) {
  const px = size ?? 24;
  return (
    <span class="logo" style={{ fontSize: `${px}px` }} role="img" aria-label="Cinco Duros">
      <span class="go" aria-hidden="true">五</span>
      <span aria-hidden="true">Dur</span>
      <svg width={px * 0.58} height={px * 0.58} viewBox="0 0 60 60" aria-hidden="true">
        <circle cx="30" cy="30" r="28" fill="var(--oro)" stroke="var(--oro-borde)" stroke-width="3" />
        <circle cx="30" cy="30" r="10" fill="var(--fondo)" stroke="var(--oro-borde)" stroke-width="3" />
      </svg>
      <span aria-hidden="true">s</span>
    </span>
  );
}

export function Euros({ c, redondeo, signo }: { c: Cents | null; redondeo?: boolean; signo?: boolean }) {
  if (c === null) return <span class="muted">pendiente</span>;
  const txt = formatEuros(c, { rounded: redondeo });
  return <span class={`num${c < 0 ? ' negativo' : ''}`}>{signo === false ? txt.replace(' €', '') : txt}</span>;
}

export function Marca({ cat }: { cat: Category }) {
  return <span class="marca" style={{ background: catColor(cat) }} aria-hidden="true" />;
}

/** Cuadrícula de conceptos agrupada por categoría (D3): tocar un concepto fija la categoría. */
export function RejillaConceptos({
  conceptos,
  elegido,
  onElegir,
  onMas,
}: {
  conceptos: Concepto[];
  elegido: string | null;
  onElegir: (id: string) => void;
  onMas?: () => void;
}) {
  return (
    <>
      {CATEGORIES.map((cat) => {
        const lista = conceptos.filter((c) => c.ambito === cat && (!c.oculto || c.id === elegido));
        return (
          <div class="grupo" key={cat} role="group" aria-label={CATEGORIA[cat]}>
            <h3><Marca cat={cat} />{CATEGORIA[cat]}</h3>
            <div class="rejilla">
              {lista.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  class="concepto"
                  aria-pressed={elegido === c.id}
                  style={{ '--cat': catColor(cat) }}
                  onClick={() => onElegir(c.id)}
                >
                  {c.nombre}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {onMas && (
        <button type="button" class="concepto mas" onClick={onMas}>Más conceptos…</button>
      )}
    </>
  );
}

export function Ventana({
  titulo,
  onCerrar,
  hoja,
  children,
}: {
  titulo: string;
  onCerrar: () => void;
  hoja?: boolean;
  children: ComponentChildren;
}) {
  const caja = useRef<HTMLDivElement>(null);
  // Se guarda al pintar por primera vez, antes de que un campo de dentro coja el foco.
  const antes = useRef(document.activeElement as HTMLElement | null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onCerrar]);
  // Accesibilidad: al abrir, el foco (y VoiceOver) entra en la ventana; al cerrar, vuelve a donde estaba.
  useEffect(() => {
    if (caja.current && !caja.current.contains(document.activeElement)) caja.current.focus();
    const volver = antes.current;
    return () => { if (volver && document.contains(volver)) volver.focus(); };
  }, []);
  return (
    <div class={`velo${hoja ? ' hoja' : ''}`} onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div class="modal" role="dialog" aria-modal="true" aria-label={titulo} ref={caja} tabIndex={-1} style={{ outline: 'none' }}>
        <div class="fila" style={{ alignItems: 'center' }}>
          <h2 class="titulo" style={{ margin: 0 }}>{titulo}</h2>
          <button type="button" class="chip-btn" onClick={onCerrar}>Cerrar</button>
        </div>
        {children}
      </div>
    </div>
  );
}
