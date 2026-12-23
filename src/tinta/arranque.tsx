/** Arranque del modo tinta: se carga aparte, así la app principal no pesa más. */
import { render } from 'preact';
import type { Repo } from '../data/repo';
import { Tinta } from './Tinta';
import './tinta.css';

export function arrancar(repo: Repo, raiz: HTMLElement): void {
  document.documentElement.classList.add('tinta-html');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#FFFFFF');
  render(<Tinta repo={repo} />, raiz);
}
