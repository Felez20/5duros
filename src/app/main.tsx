import { render } from 'preact';
import { KakeboDB } from '../data/db';
import { kakeboActual, nombreBD } from '../data/kakebos';
import { Repo } from '../data/repo';
import { App } from './App';
import './app.css';

// Cada Kakebo tiene su base de datos local; se abre la del Kakebo elegido.
const repo = new Repo(new KakeboDB(nombreBD(kakeboActual())));
repo.init().then(() => render(<App repo={repo} />, document.getElementById('app')!));

// Pide al navegador que no borre los datos locales por falta de espacio.
navigator.storage?.persist?.().catch(() => undefined);

// App sin conexión: el trabajador guarda la app en el dispositivo.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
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
