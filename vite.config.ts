import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { createHash } from 'node:crypto';

/**
 * Genera sw.js con la lista de ficheros de la compilación, para que la app
 * funcione sin conexión. La versión cambia con cada compilación distinta.
 */
function trabajadorSinConexion(): Plugin {
  return {
    name: 'trabajador-sin-conexion',
    apply: 'build',
    generateBundle(_opts, bundle) {
      // Fuera: piezas opcionales de jsPDF que la app no usa (html2canvas, purify, canvg).
      const ficheros = Object.keys(bundle).filter((f) => !f.endsWith('.map') && !f.includes('pruebas') && !/html2canvas|purify|index\.es/.test(f));
      const publicos = ['manifest.webmanifest', 'icono-192.png', 'icono-512.png', 'apple-touch-icon.png', 'favicon.png'];
      const lista = ['./', ...ficheros.map((f) => './' + f), ...publicos.map((f) => './' + f)];
      const version = createHash('sha256').update(lista.join('|')).digest('hex').slice(0, 12);
      const codigo = `// Generado al compilar. Versión ${version}
const CACHE = '5duros-${version}';
const FICHEROS = ${JSON.stringify(lista)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHEROS)));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('5duros-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'actualizar') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => caches.match('./', { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
// Avisos (F8)
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { cuerpo: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || '五Duros', { body: d.cuerpo || '', icon: './icono-192.png', badge: './icono-192.png' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    for (const w of ws) if ('focus' in w) return w.focus();
    return self.clients.openWindow('./');
  }));
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: codigo });
    },
  };
}

// Rutas relativas: funciona en GitHub Pages (/5duros/) y en local
export default defineConfig({
  base: './',
  plugins: [preact(), trabajadorSinConexion()],
  build: {
    rollupOptions: {
      input: { app: 'index.html', pruebas: 'pruebas.html' },
    },
  },
});
