/**
 * Modo tinta (etapa 2, decisión K1): interfaz propia para pantallas de tinta
 * electrónica como la del Mudita Kompakt. Se activa sola dentro del APK y, para
 * probarla en un navegador, con ?tinta=1 (y se quita con ?tinta=0).
 */
const K_TINTA = '5duros-tinta';

/** true dentro de la app de Android (Capacitor). */
export function esApk(): boolean {
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !!cap?.isNativePlatform?.();
}

export function modoTinta(): boolean {
  const p = new URLSearchParams(location.search).get('tinta');
  if (p === '1') localStorage.setItem(K_TINTA, '1');
  if (p === '0') localStorage.removeItem(K_TINTA);
  return esApk() || localStorage.getItem(K_TINTA) === '1';
}
