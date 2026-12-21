/**
 * Ver › Año: plan del año (F1.1 compromiso, F1.3 metas, F1.2 imprevistos) y
 * resumen mes a mes. Los textos del compromiso son propios (DS20, RNF10).
 */
import { useState } from 'preact/hooks';
import { formatDate, kakeboYear } from '../core/calendar';
import { parseEuros, type Cents } from '../core/money';
import { resumenAnual, type Datos } from '../data/cuentas';
import { useLive, type Repo } from '../data/repo';
import { Euros } from './piezas';
import { MESES, capital } from './textos';

export const COMPROMISO = [
  'Apuntaré cada gasto, también los pequeños.',
  'Antes de comprar, me preguntaré si lo necesito o solo lo quiero.',
  'Cada mes apartaré algo para mí, aunque sea poco.',
  'Revisaré mis cuentas cada semana, con calma y sin culpa.',
  'Cerraré cada mes mirando qué ha ido bien y qué puedo mejorar.',
  'Mi dinero está al servicio de lo que de verdad me importa.',
];

function leer(t: string): Cents {
  try { return t.trim() ? parseEuros(t) : 0; } catch { return 0; }
}

export function PlanAnio({ repo, datos, year, redondeo, ancha, onMes }: {
  repo: Repo; datos: Datos; year: number; redondeo: boolean; ancha: boolean; onMes: (month: number) => void;
}) {
  const anio = useLive(() => repo.db.anios.get(String(year)), [year]);
  const metas = (useLive(() => repo.db.metas.where('anio').equals(year).toArray(), [year]) ?? []).filter((m) => !m.borrado);
  const imprevistos = (useLive(() => repo.db.imprevistos.where('anio').equals(year).toArray(), [year]) ?? []).filter((m) => !m.borrado).sort((a, b) => a.month - b.month);
  const [nombre, setNombre] = useState('');
  const [meta, setMeta] = useState('');
  const [plazo, setPlazo] = useState<'corto' | 'medio'>('corto');
  const [im, setIm] = useState({ month: 1, concepto: '', importe: '' });
  const [error, setError] = useState<string | null>(null);
  const filas = resumenAnual(datos, year);
  const ky = kakeboYear(year);
  const intenta = async (f: () => Promise<unknown>) => { try { await f(); setError(null); return true; } catch (e) { setError((e as Error).message); return false; } };

  const firmado = anio?.compromiso.firmado;
  return (
    <div class={ancha ? 'resumen3' : 'col'} style={ancha ? { gridTemplateColumns: '1fr 1fr', alignItems: 'start' } : undefined}>
      <div class="col">
        <div class="tarjeta pad">
          <h2 class="titulo" style={{ fontSize: '16px', marginTop: 0 }}>Mi compromiso para {year}</h2>
          <ol class="compromiso">{COMPROMISO.map((t) => <li key={t}>{t}</li>)}</ol>
          {firmado ? (
            <div class="fila"><span class="serif" style={{ fontSize: '18px' }}>{anio!.compromiso.nombre}</span><small class="muted">Firmado el {formatDate(firmado.slice(0, 10))}</small></div>
          ) : (
            <div style={{ display: 'flex', gap: '6px' }}>
              <input class="campo" placeholder="Tu nombre" value={nombre} onInput={(e) => setNombre((e.target as HTMLInputElement).value)} aria-label="Tu nombre para firmar" />
              <button type="button" class="btn" disabled={!nombre.trim()} onClick={() => intenta(() => repo.firmarCompromiso(year, nombre))}>Firmar</button>
            </div>
          )}
        </div>

        <div class="tarjeta pad">
          <h2 class="titulo" style={{ fontSize: '16px', marginTop: 0 }}>Metas del año</h2>
          <div class="muted" style={{ fontSize: '12px' }}>Se muestran al preparar cada mes. Márcalas cuando las consigas.</div>
          {(['corto', 'medio'] as const).map((pz) => {
            const lista = metas.filter((m) => m.plazo === pz);
            return lista.length > 0 && (
              <div key={pz} style={{ marginTop: '8px' }}>
                <b style={{ fontSize: '13px' }}>{pz === 'corto' ? 'A corto plazo' : 'A medio plazo'}</b>
                <div class="lista">
                  {lista.map((m) => (
                    <label class="item" key={m.id}>
                      <span style={{ display: 'flex', gap: '8px', alignItems: 'center', textDecoration: m.hecha ? 'line-through' : undefined }}>
                        <input type="checkbox" checked={m.hecha} onChange={(e) => repo.marcarMeta(m.id, (e.target as HTMLInputElement).checked)} />{m.texto}
                      </span>
                      <button type="button" class="chip-btn" aria-label={`Quitar ${m.texto}`} onClick={() => repo.borrarMeta(m.id)}>✕</button>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
          <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
            <input class="campo" style={{ flex: '1 1 180px' }} placeholder="Por ejemplo: fondo para el verano" value={meta} onInput={(e) => setMeta((e.target as HTMLInputElement).value)} aria-label="Nueva meta" />
            <select class="campo" style={{ width: 'auto' }} value={plazo} onChange={(e) => setPlazo((e.target as HTMLSelectElement).value as 'corto' | 'medio')} aria-label="Plazo">
              <option value="corto">Corto plazo</option>
              <option value="medio">Medio plazo</option>
            </select>
            <button type="button" class="btn sec" disabled={!meta.trim()} onClick={async () => { if (await intenta(() => repo.guardarMeta(year, meta, plazo))) setMeta(''); }}>+</button>
          </div>
        </div>
      </div>

      <div class="col">
        <div class="tarjeta pad">
          <h2 class="titulo" style={{ fontSize: '16px', marginTop: 0 }}>Previsión de imprevistos</h2>
          <div class="muted" style={{ fontSize: '12px' }}>Gastos excepcionales que ya ves venir (seguro del coche, dentista…). Entran solos en los gastos fijos al preparar su mes.</div>
          <div class="lista">
            {imprevistos.map((x) => (
              <div class="item" key={x.id}>
                <span><small class="muted">{capital(MESES[x.month - 1])}</small> · {x.concepto}</span>
                <span style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <Euros c={x.importe} redondeo={redondeo} />
                  <button type="button" class="chip-btn" aria-label={`Quitar ${x.concepto}`} onClick={() => repo.borrarImprevisto(x.id)}>✕</button>
                </span>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
            <select class="campo" style={{ width: 'auto' }} value={im.month} aria-label="Mes" onChange={(e) => setIm({ ...im, month: Number((e.target as HTMLSelectElement).value) })}>
              {MESES.map((m, i) => <option key={m} value={i + 1}>{capital(m)}</option>)}
            </select>
            <input class="campo" style={{ flex: '1 1 140px' }} placeholder="Concepto" value={im.concepto} onInput={(e) => setIm({ ...im, concepto: (e.target as HTMLInputElement).value })} aria-label="Concepto" />
            <input class="campo" style={{ width: '100px' }} inputMode="decimal" placeholder="Importe" value={im.importe} onInput={(e) => setIm({ ...im, importe: (e.target as HTMLInputElement).value })} aria-label="Importe" />
            <button type="button" class="btn sec" disabled={!im.concepto.trim() || leer(im.importe) <= 0} onClick={async () => {
              if (await intenta(() => repo.guardarImprevisto({ anio: year, month: im.month, concepto: im.concepto, importe: leer(im.importe) }))) setIm({ ...im, concepto: '', importe: '' });
            }}>+</button>
          </div>
          {imprevistos.length > 0 && <div class="fila" style={{ marginTop: '8px', fontWeight: 600 }}><span>Total previsto</span><Euros c={imprevistos.reduce((a, x) => a + x.importe, 0)} redondeo={redondeo} /></div>}
        </div>

        <div class="tarjeta pad">
          <h2 class="titulo" style={{ fontSize: '16px', marginTop: 0 }}>Mes a mes</h2>
          <div class="muted" style={{ fontSize: '12px', marginBottom: '6px' }}>Del {formatDate(ky.start)} al {formatDate(ky.end)}. Toca un mes para verlo.</div>
          <table class="anual">
            <thead><tr><th>Mes</th><th>④ Disponible</th><th>⑤ Gastado</th><th>Ahorro</th></tr></thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.id} onClick={() => onMes(f.month)} style={{ cursor: 'pointer' }}>
                  <td>{capital(MESES[f.month - 1])}{f.estado === 'cerrado' ? ' 🔒' : ''}</td>
                  <td>{f.available === null ? <span class="muted">—</span> : <Euros c={f.available} redondeo={redondeo} />}</td>
                  <td>{f.spent ? <Euros c={f.spent} redondeo={redondeo} /> : <span class="muted">—</span>}</td>
                  <td>{f.ahorro === null ? <span class="muted">—</span> : <Euros c={f.ahorro} redondeo={redondeo} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {error && <div class="aviso" role="alert">{error}</div>}
      </div>
    </div>
  );
}
