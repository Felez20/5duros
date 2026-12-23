import { render } from 'preact';
import { KakeboDB } from '../data/db';
import { kakeboActual, nombreBD } from '../data/kakebos';
import { Repo } from '../data/repo';
import { esApk, modoTinta } from '../tinta/modo';
import { App } from './App';
import './app.css';

// Cada Kakebo tiene su base de datos local; se abre la del Kakebo elegido.
const repo = new Repo(new KakeboDB(nombreBD(kakeboActual())));
const raiz = document.getElementById('app')!;
// Modo tinta (Mudita Kompakt, K1): otra pantalla con los mismos datos y cálculos.
if (modoTinta()) repo.init().then(() => import('../tinta/arranque')).then((m) => m.arrancar(repo, raiz));
else repo.init().then(() => render(<App repo={repo} />, raiz));

// Sin zoom en iPhone y iPad (decisión de Miquel). Safari no siempre hace caso
// al viewport ni al CSS, así que: el pellizco se cancela, y el segundo toque
// rápido en el mismo sitio se convierte en un toque normal. No afecta a los
// desplazamientos ni a los campos de texto.
{
  const sinZoom = (e: Event) => e.preventDefault();
  document.addEventListener('gesturestart', sinZoom, { passive: false });
  document.addEventListener('gesturechange', sinZoom, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
}
{
  let ultimo = 0, x0 = 0, y0 = 0, ux = 0, uy = 0;
  document.addEventListener('touchstart', (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (e.touches.length || e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    if (Math.abs(t.clientX - x0) > 10 || Math.abs(t.clientY - y0) > 10) { ultimo = 0; return; } // era un desplazamiento
    const el = e.target as HTMLElement;
    const doble = e.timeStamp - ultimo < 350 && Math.abs(t.clientX - ux) < 40 && Math.abs(t.clientY - uy) < 40;
    ultimo = e.timeStamp; ux = t.clientX; uy = t.clientY;
    if (!doble || el.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault(); // evita el zoom…
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); // …pero el toque cuenta (p. ej. dos veces la misma cifra)
  }, { passive: false });
}

// Pide al navegador que no borre los datos locales por falta de espacio.
navigator.storage?.persist?.().catch(() => undefined);

// App sin conexión: el trabajador guarda la app en el dispositivo.
// Dentro del APK la app ya va en el teléfono: no hace falta el trabajador.
if ('serviceWorker' in navigator && import.meta.env.PROD && !esApk()) {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const avisar = (w: ServiceWorker) => window.dispatchEvent(new CustomEvent('nueva-version', { detail: w }));
    if (reg.waiting && navigator.serviceWorker.controller) avisar(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) avisar(w);
      });
    });
    // Comprueba si hay versión nueva al volver a la app.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => undefined); });
  }).catch(() => undefined);
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!recargando) { recargando = true; location.reload(); } });
}
