/** Arranque del modo tinta: se carga aparte, así la app principal no pesa más. */
import { render } from 'preact';
import type { Repo } from '../data/repo';
import { Tinta } from './Tinta';
import './tinta.css';

/**
 * Tamaño de letra base: el diseño mide 30 × 50 rem (480 × 800 a 16 px), con 2 rem de margen. Se
 * calcula con el espacio que de verdad queda libre en la pantalla, sin la
 * barra de la hora y la batería, para que cada pantalla quepa entera.
 */
let anchoBase = 0;
let altoBase = 0;
function ajustarLetra(): void {
  const sonda = document.createElement('div');
  sonda.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';
  document.body.appendChild(sonda);
  const cs = getComputedStyle(sonda);
  const barras = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  sonda.remove();
  const ancho = document.documentElement.clientWidth;
  const alto = document.documentElement.clientHeight - (barras || 0);
  if (alto <= 0 || ancho <= 0) return;
  // Al abrirse el teclado la pantalla se queda más baja pero igual de ancha:
  // entonces la letra no cambia (la pantalla se desplaza). Solo se recalcula
  // si cambia el ancho o si hay más alto que antes.
  if (ancho === anchoBase && alto <= altoBase) return;
  if (ancho !== anchoBase) altoBase = 0;
  anchoBase = ancho;
  altoBase = Math.max(altoBase, alto);
  document.documentElement.style.fontSize = `${Math.min(ancho / 30, altoBase / 52)}px`;
}

export function arrancar(repo: Repo, raiz: HTMLElement): void {
  document.documentElement.classList.add('tinta-html');
  ajustarLetra();
  window.addEventListener('resize', ajustarLetra);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#FFFFFF');
  render(<Tinta repo={repo} />, raiz);
}
