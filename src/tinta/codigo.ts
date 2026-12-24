/**
 * Bloqueo con código en el modo tinta. El Kompakt no tiene Face ID y su
 * navegador interno no ofrece llaves de acceso, así que la app se bloquea con
 * un código de 4 a 8 cifras. Se guarda solo una huella del código (PBKDF2 con
 * sal), nunca el código. Si se olvida, se abre con la contraseña de la cuenta.
 */
const K_CODIGO = '5duros-tinta-codigo';
const VUELTAS = 150_000;

const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)));
const deB64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function huella(codigo: string, sal: Uint8Array<ArrayBuffer>): Promise<string> {
  const clave = await crypto.subtle.importKey('raw', new TextEncoder().encode(codigo), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: VUELTAS }, clave, 256);
  return b64(bits);
}

export const codigoValido = (c: string) => /^\d{4,8}$/.test(c);

export interface Almacen { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export function crearBloqueo(almacen: Almacen = localStorage) {
  return {
    activo: () => !!almacen.getItem(K_CODIGO),
    async poner(codigo: string): Promise<void> {
      if (!codigoValido(codigo)) throw new Error('El código tiene que tener de 4 a 8 cifras.');
      const sal = crypto.getRandomValues(new Uint8Array(16));
      almacen.setItem(K_CODIGO, JSON.stringify({ sal: b64(sal), h: await huella(codigo, sal) }));
    },
    quitar: () => almacen.removeItem(K_CODIGO),
    async comprobar(codigo: string): Promise<boolean> {
      const v = almacen.getItem(K_CODIGO);
      if (!v) return true;
      try {
        const { sal, h } = JSON.parse(v) as { sal: string; h: string };
        return (await huella(codigo, deB64(sal))) === h;
      } catch {
        return false;
      }
    },
  };
}
