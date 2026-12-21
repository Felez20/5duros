/** Abre las copias nocturnas cifradas (AES-GCM con clave derivada por PBKDF2-SHA256). */
export interface CopiaCifrada { app: '5duros'; cifrado: 'AES-GCM'; kdf: 'PBKDF2-SHA256'; iter: number; sal: string; iv: string; datos: string }

export const esCifrada = (x: unknown): x is CopiaCifrada =>
  !!x && typeof x === 'object' && (x as CopiaCifrada).app === '5duros' && (x as CopiaCifrada).cifrado === 'AES-GCM';

const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function descifrar(c: CopiaCifrada, pass: string): Promise<unknown> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  const llave = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: deB64(c.sal), iterations: c.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt'],
  );
  try {
    const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(c.iv) }, llave, deB64(c.datos));
    return JSON.parse(new TextDecoder().decode(claro));
  } catch {
    throw new Error('Contraseña de la copia incorrecta.');
  }
}
