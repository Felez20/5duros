/**
 * Importes en céntimos enteros (RN12, RNF1).
 * 12,50 € se guarda y se calcula como 1250. Nunca se usan decimales aproximados.
 */
export type Cents = number;

export class MoneyError extends Error {}

/** Comprueba que un valor es un número entero de céntimos. */
export function assertCents(value: number, label = 'importe'): Cents {
  if (!Number.isSafeInteger(value)) {
    throw new MoneyError(`${label} debe ser un número entero de céntimos: ${value}`);
  }
  return value;
}

/** Comprueba que un importe introducido por la persona es mayor que cero (RN2). */
export function assertPositive(value: number, label = 'importe'): Cents {
  assertCents(value, label);
  if (value <= 0) throw new MoneyError(`${label} debe ser mayor que cero`);
  return value;
}

/** Suma una lista de importes en céntimos. */
export function sum(values: readonly Cents[]): Cents {
  let total = 0;
  for (const v of values) total += assertCents(v);
  return assertCents(total, 'suma');
}

/**
 * Convierte el texto que escribe la persona a céntimos, sin pasar por decimales.
 * Acepta «12», «12,5», «12,50», «1.234,56», «12.50» (punto decimal si solo hay
 * un punto seguido de 1 o 2 cifras) y espacios o el símbolo €.
 */
export function parseEuros(input: string): Cents {
  let s = input.replace(/€/g, '').replace(/\s/g, '');
  if (s === '') throw new MoneyError('importe vacío');
  let negative = false;
  if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1);
  }
  let intPart: string;
  let decPart = '';
  if (s.includes(',')) {
    const parts = s.split(',');
    if (parts.length !== 2) throw new MoneyError(`importe no válido: ${input}`);
    intPart = parts[0].replace(/\./g, '');
    decPart = parts[1];
  } else if (/^\d+\.\d{1,2}$/.test(s)) {
    [intPart, decPart] = s.split('.');
  } else {
    intPart = s.replace(/\./g, '');
  }
  if (intPart === '') intPart = '0';
  if (!/^\d+$/.test(intPart) || !/^\d{0,2}$/.test(decPart)) {
    throw new MoneyError(`importe no válido: ${input}`);
  }
  const cents = Number(intPart) * 100 + Number(decPart.padEnd(2, '0'));
  return assertCents(negative ? -cents : cents);
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Formato español: 1.234,56 € (CA-A6).
 * Con `rounded` muestra euros enteros (F10.3); lo guardado sigue en céntimos.
 */
export function formatEuros(cents: Cents, opts: { rounded?: boolean } = {}): string {
  assertCents(cents);
  const negative = cents < 0;
  const abs = Math.abs(cents);
  let text: string;
  if (opts.rounded) {
    // Redondeo al euro más cercano; las mitades se alejan de cero.
    const euros = Math.floor((abs + 50) / 100);
    text = `${groupThousands(String(euros))} €`;
  } else {
    const euros = Math.floor(abs / 100);
    const rest = String(abs % 100).padStart(2, '0');
    text = `${groupThousands(String(euros))},${rest} €`;
  }
  return negative && text !== '0 €' ? `−${text}` : text;
}
