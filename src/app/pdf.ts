/**
 * Recuento del año en PDF (F9.5), generado en el propio dispositivo: funciona
 * también en la app instalada del iPhone, donde no se puede imprimir.
 */
import { formatEuros, sum, type Cents } from '../core/money';
import { CATEGORIES } from '../core/month';
import { kakeboYear, formatDate } from '../core/calendar';
import { categoryPercentages } from '../core/year';
import { ahorroAnual, categoriasDelAnio, resumenAnual, saldoHucha, type Datos } from '../data/cuentas';
import type { Anio, Meta } from '../data/db';
import { traducirTexto } from './idioma';
import { CATEGORIA, MESES, capital } from './textos';

const COLOR: Record<string, [number, number, number]> = {
  supervivencia: [59, 90, 122], ocio: [199, 116, 58], cultura: [111, 132, 69], extras: [107, 78, 122],
};
const TINTA: [number, number, number] = [43, 39, 34];
const GRIS: [number, number, number] = [110, 104, 94];
const ACENTO: [number, number, number] = [181, 56, 43];

export async function pdfAnual(datos: Datos, year: number, anio: Anio | undefined, metas: Meta[], preguntas: { k: string; q: string }[]): Promise<File> {
  const { jsPDF } = await import('jspdf');
  const ca = document.documentElement.lang === 'ca';
  const t = (s: string) => (ca ? traducirTexto(s) : s);
  const eur = (c: Cents | null) => (c === null ? '—' : formatEuros(c));
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 16;
  let y = 18;
  const texto = (s: string, x: number, yy: number, o: { size?: number; bold?: boolean; color?: [number, number, number]; align?: 'left' | 'right' | 'center' } = {}) => {
    doc.setFont('helvetica', o.bold ? 'bold' : 'normal');
    doc.setFontSize(o.size ?? 10);
    doc.setTextColor(...(o.color ?? TINTA));
    doc.text(s, x, yy, { align: o.align ?? 'left' });
  };
  const salto = (alto: number) => { if (y + alto > 282) { doc.addPage(); y = 18; } };

  const ky = kakeboYear(year);
  texto('Cinco Duros', M, y, { size: 10, color: ACENTO, bold: true });
  texto(`${t('Del')} ${formatDate(ky.start)} ${t('al')} ${formatDate(ky.end)}`, W - M, y, { size: 9, color: GRIS, align: 'right' });
  y += 9;
  texto(`${ca ? 'Recompte de' : 'Recuento de'} ${year}`, M, y, { size: 20, bold: true });
  y += 10;

  // Cifras principales
  const filas = resumenAnual(datos, year);
  const cats = categoriasDelAnio(datos, year);
  const gasto = sum(CATEGORIES.map((c) => cats[c]));
  const cifras: [string, string][] = [
    [t('Ahorro acumulado'), eur(ahorroAnual(datos, year))],
    [t('Hucha'), eur(saldoHucha(datos))],
    [t('Gasto del año'), eur(gasto)],
    [ca ? 'Mesos tancats' : 'Meses cerrados', `${filas.filter((f) => f.estado === 'cerrado').length} / 12`],
  ];
  const ancho = (W - 2 * M - 9) / 4;
  cifras.forEach(([n, v], i) => {
    const x = M + i * (ancho + 3);
    doc.setDrawColor(217, 207, 187); doc.setFillColor(250, 246, 236);
    doc.roundedRect(x, y, ancho, 18, 2, 2, 'FD');
    texto(n, x + 3, y + 6, { size: 8, color: GRIS });
    texto(v, x + 3, y + 14, { size: 13, bold: true, color: i === 0 ? ACENTO : TINTA });
  });
  y += 27;

  // Tabla del año
  texto(t('Tabla del año'), M, y, { size: 13, bold: true }); y += 6;
  const cols = [t('Mes'), t('Ingresos'), t('Gastos fijos'), ca ? 'Disponible' : 'Disponible', t('Gastado'), t('Ahorro')];
  const xs = [M, 70, 98, 126, 154, W - M];
  cols.forEach((c, i) => texto(c, xs[i], y, { size: 8, bold: true, color: GRIS, align: i === 0 ? 'left' : 'right' }));
  y += 2; doc.setDrawColor(217, 207, 187); doc.line(M, y, W - M, y); y += 5;
  for (const f of filas) {
    const vals = [f.income, f.fixed, f.available, f.spent || null, f.ahorro];
    texto(t(capital(MESES[f.month - 1])) + (f.estado === 'cerrado' ? ' ·' : ''), xs[0], y, { size: 9 });
    vals.forEach((v, i) => texto(eur(v), xs[i + 1], y, { size: 9, align: 'right' }));
    y += 5.5;
  }
  doc.line(M, y - 3.5, W - M, y - 3.5);
  texto(t('Total'), xs[0], y + 1, { size: 9, bold: true });
  (['income', 'fixed', 'available', 'spent', 'ahorro'] as const).forEach((k, i) => texto(eur(sum(filas.map((f) => f[k] ?? 0))), xs[i + 1], y + 1, { size: 9, bold: true, align: 'right' }));
  y += 10;
  texto(ca ? '· mes tancat' : '· mes cerrado', M, y, { size: 7, color: GRIS }); y += 8;

  // Disponible y gastado por mes
  salto(62);
  texto(t('④ Disponible y ⑤ gastado').replace('④ ', '').replace('⑤ ', ''), M, y, { size: 13, bold: true }); y += 4;
  const azul = COLOR.supervivencia, naranja = COLOR.ocio;
  doc.setFillColor(...azul); doc.rect(M, y, 3, 3, 'F'); texto('Disponible', M + 5, y + 2.6, { size: 8, color: GRIS });
  doc.setFillColor(...naranja); doc.rect(M + 28, y, 3, 3, 'F'); texto(t('Gastado'), M + 33, y + 2.6, { size: 8, color: GRIS });
  y += 6;
  const alto = 38, base = y + alto, paso = (W - 2 * M) / 12;
  const max = Math.max(1, ...filas.flatMap((f) => [f.available ?? 0, f.spent]));
  doc.setDrawColor(217, 207, 187); doc.line(M, base, W - M, base);
  filas.forEach((f, i) => {
    const x = M + i * paso + paso / 2 - 4;
    const h1 = ((f.available ?? 0) / max) * alto, h2 = (f.spent / max) * alto;
    if (h1 > 0) { doc.setFillColor(...azul); doc.rect(x, base - h1, 3.5, h1, 'F'); }
    if (h2 > 0) { doc.setFillColor(...naranja); doc.rect(x + 4.5, base - h2, 3.5, h2, 'F'); }
    texto(t(MESES[f.month - 1]).slice(0, 3), M + i * paso + paso / 2, base + 4, { size: 7, color: GRIS, align: 'center' });
  });
  y = base + 12;

  // Categorías
  salto(40);
  texto(t('Gasto por categoría'), M, y, { size: 13, bold: true }); y += 7;
  const pct = categoryPercentages(cats);
  const maxC = Math.max(1, ...CATEGORIES.map((c) => cats[c]));
  for (const c of CATEGORIES) {
    texto(t(CATEGORIA[c]), M, y, { size: 9 });
    texto(`${eur(cats[c])}  ${pct[c]}`, W - M, y, { size: 9, bold: true, align: 'right' });
    y += 2;
    doc.setFillColor(228, 219, 200); doc.roundedRect(M, y, W - 2 * M, 2.5, 1.2, 1.2, 'F');
    if (cats[c] > 0) { doc.setFillColor(...COLOR[c]); doc.roundedRect(M, y, ((W - 2 * M) * cats[c]) / maxC, 2.5, 1.2, 1.2, 'F'); }
    y += 8;
  }

  // Compromiso, metas y cuestionario
  const resp = anio?.cuestionario.respuestas ?? {};
  if (anio?.compromiso.firmado || metas.length || Object.keys(resp).length) {
    salto(30);
    y += 2;
    texto(ca ? "Reflexió de l'any" : 'Reflexión del año', M, y, { size: 13, bold: true }); y += 7;
    if (anio?.compromiso.firmado) { texto(`${ca ? 'Compromís signat per' : 'Compromiso firmado por'} ${anio.compromiso.nombre}, ${formatDate(anio.compromiso.firmado.slice(0, 10))}.`, M, y, { size: 9 }); y += 6; }
    if (metas.length) {
      texto(`${ca ? 'Metes complertes' : 'Metas cumplidas'}: ${metas.filter((m) => m.hecha).length} / ${metas.length}`, M, y, { size: 9, bold: true }); y += 5;
      for (const m of metas) { salto(6); texto(`${m.hecha ? '[x]' : '[ ]'} ${m.texto}`, M + 2, y, { size: 9 }); y += 5; }
      y += 2;
    }
    const opciones: Record<string, string> = { si: t('Sí'), casi: t('En parte'), no: t('No') };
    for (const { k, q } of preguntas) {
      const r = resp[k];
      if (!r) continue;
      salto(14);
      texto(t(q), M, y, { size: 9, bold: true }); y += 5;
      const lineas = doc.splitTextToSize(opciones[r] ?? r, W - 2 * M - 4) as string[];
      for (const l of lineas) { salto(6); texto(l, M + 2, y, { size: 9 }); y += 4.6; }
      y += 2;
    }
  }

  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    texto(`Cinco Duros · ${year} · ${i}/${n}`, W / 2, 291, { size: 7, color: GRIS, align: 'center' });
  }
  const blob = doc.output('blob');
  return new File([blob], `5duros-recuento-${year}.pdf`, { type: 'application/pdf' });
}

/** Comparte el PDF (iPhone y iPad: Guardar en Archivos, AirDrop…) o lo descarga. Llamar desde un toque. */
export async function entregarPdf(f: File): Promise<void> {
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [f] })) {
    try { await nav.share({ files: [f], title: f.name }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f);
  a.download = f.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}
