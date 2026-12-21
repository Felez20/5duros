/**
 * Cerrar el mes (CU7): resumen, destino del saldo, evaluación y reflexión con
 * datos de apoyo, confirmar. Tras confirmar el mes queda bloqueado (RN14).
 */
import { useState } from 'preact/hooks';
import { parseEuros, type Cents } from '../core/money';
import { CATEGORIES, type DestinationPart } from '../core/month';
import { ahorroDe, presupuestoDe, resultadoDe, type Datos } from '../data/cuentas';
import type { Mes, ObjetivoPromesa, Respuesta3 } from '../data/db';
import type { Repo } from '../data/repo';
import { CATEGORIA, MESES, rangoCorto } from './textos';
import { Euros, Marca, Ventana } from './piezas';

const PASOS = ['Resumen', 'Destino del saldo', 'Evaluación', 'Confirmar'];
const SOBRANTE = [['ahorro', 'Al ahorro'], ['mes_siguiente', 'Al mes siguiente'], ['hucha', 'A la hucha']] as const;
const DEFICIT = [['restar_del_siguiente', 'Restar del mes siguiente'], ['cubrir_con_ahorro', 'Cubrir con ahorro'], ['solo_anotar', 'Solo anotarlo']] as const;

function leer(t: string): Cents {
  try { return t.trim() ? parseEuros(t) : 0; } catch { return 0; }
}

export function Cerrar({ repo, mes, datos, objetivos, hoy, redondeo, onCerrar }: {
  repo: Repo; mes: Mes; datos: Datos; objetivos: ObjetivoPromesa[]; hoy: string; redondeo: boolean; onCerrar: () => void;
}) {
  const [paso, setPaso] = useState(0);
  const [partes, setPartes] = useState<Record<string, string>>({});
  const [ev, setEv] = useState<{ objetivos: Respuesta3 | null; promesas: Respuesta3 | null; ahorro: 'si' | 'no' | null }>({ objetivos: null, promesas: null, ahorro: null });
  const [reflexion, setReflexion] = useState('');
  const [error, setError] = useState<string | null>(null);

  const b = presupuestoDe(datos, mes.id)!;
  const r = resultadoDe(datos, mes.id)!;
  const saldo = r.balance;
  const destinos = saldo >= 0 ? SOBRANTE : DEFICIT;
  const reparto: DestinationPart[] = destinos
    .map(([k]) => ({ destination: k, amount: leer(partes[k] ?? '') }))
    .filter((p) => p.amount > 0) as DestinationPart[];
  const suma = reparto.reduce((a, p) => a + p.amount, 0);
  const cuadra = saldo === 0 || suma === Math.abs(saldo);
  const ahorroPrevisto = ahorroDe(datos, mes.id, reparto);
  const total = r.spent || 1;
  const objs = objetivos.filter((o) => o.tipo === 'objetivo');
  const pros = objetivos.filter((o) => o.tipo === 'promesa');
  const conAhorroPrevio = mes.opcion !== 'A';

  const todoA = (k: string) => setPartes({ [k]: (Math.abs(saldo) / 100).toFixed(2).replace('.', ',') });

  const confirmar = async () => {
    try {
      await repo.cerrarMes(mes.id, { reparto, evaluacion: ev, reflexion, hoy });
      onCerrar();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const Opciones = ({ valor, set, si3 }: { valor: string | null; set: (v: never) => void; si3: boolean }) => (
    <div class="seg">
      {(si3 ? [['si', 'Sí'], ['casi', 'Casi'], ['no', 'No']] : [['si', 'Sí'], ['no', 'No']]).map(([k, n]) => (
        <button type="button" key={k} aria-pressed={valor === k} onClick={() => set(k as never)}>{n}</button>
      ))}
    </div>
  );

  return (
    <Ventana titulo={`Cerrar ${MESES[mes.month - 1]}`} onCerrar={onCerrar}>
      <div class="seg" aria-label="Pasos">
        {PASOS.map((n, i) => (
          <button type="button" key={n} aria-pressed={paso === i} onClick={() => setPaso(i)} style={{ fontSize: '11px', padding: '6px 2px' }}>
            {i + 1}<span class="oculto-visual"> {n}</span>
          </button>
        ))}
      </div>
      <h3 class="serif" style={{ margin: '4px 0 0' }}>{paso + 1}. {PASOS[paso]}</h3>

      {paso === 0 && (
        <>
          <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div class="fila"><span>④ Disponible</span><Euros c={b.available} redondeo={redondeo} /></div>
            <div class="fila"><span>⑤ Gastado</span><Euros c={r.spent} redondeo={redondeo} /></div>
            <div class="fila cifra quedan" style={{ fontSize: '20px' }}><span>Saldo final</span><Euros c={saldo} redondeo={redondeo} /></div>
          </div>
          <div class="lista">
            {r.weeks.map((w) => (
              <div class="item" key={w.index}><span>S{w.index} · {rangoCorto(w.start, w.end)}</span><Euros c={w.spent} redondeo={redondeo} /></div>
            ))}
          </div>
          <div class="lista">
            {CATEGORIES.map((c) => (
              <div class="item" key={c}>
                <span style={{ display: 'flex', gap: '8px', alignItems: 'center' }}><Marca cat={c} />{CATEGORIA[c]}</span>
                <span><Euros c={r.byCategory[c]} redondeo={redondeo} /> <small class="muted">{Math.round((r.byCategory[c] / total) * 1000) / 10} %</small></span>
              </div>
            ))}
          </div>
        </>
      )}

      {paso === 1 && (
        <>
          {saldo === 0 ? (
            <div class="aviso">El saldo es exactamente 0: no hay nada que repartir.</div>
          ) : (
            <>
              <div class="muted" style={{ fontSize: '13px' }}>
                {saldo > 0 ? <>Te sobran <b><Euros c={saldo} /></b>. Repártelos como quieras; la suma debe ser exacta.</> : <>Te faltan <b><Euros c={-saldo} /></b>. Decide cómo cubrirlos.</>}
              </div>
              {destinos.map(([k, n]) => (
                <div key={k} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <label for={`d-${k}`} style={{ flex: 1 }}>{n}</label>
                  <button type="button" class="chip-btn" onClick={() => todoA(k)}>Todo</button>
                  <input id={`d-${k}`} class="campo" style={{ width: '120px' }} inputMode="decimal" placeholder="0,00" value={partes[k] ?? ''}
                    onInput={(e) => setPartes({ ...partes, [k]: (e.target as HTMLInputElement).value })} />
                </div>
              ))}
              <div class={`fila${cuadra ? '' : ' quedan'}`} style={{ fontWeight: 600 }}>
                <span>{cuadra ? 'Reparto correcto' : 'Falta por repartir'}</span>
                <Euros c={Math.abs(saldo) - suma} />
              </div>
            </>
          )}
          <div class="fila"><span>Ahorro del mes resultante</span><b><Euros c={ahorroPrevisto} /></b></div>
        </>
      )}

      {paso === 2 && (
        <>
          <div class="aviso" style={{ fontSize: '13px' }}>
            Datos de apoyo: gastaste <Euros c={r.spent} /> de <Euros c={b.available} />; la categoría con más gasto fue {CATEGORIA[[...CATEGORIES].sort((a, c) => r.byCategory[c] - r.byCategory[a])[0]]}. Las respuestas son tuyas.
          </div>
          <div>
            <b>¿Has alcanzado tus objetivos?</b>
            {objs.length > 0 && <div class="muted" style={{ fontSize: '12px' }}>{objs.map((o) => `${o.cumplido ? '✓' : '○'} ${o.texto}`).join(' · ')}</div>}
            <Opciones valor={ev.objetivos} set={(v) => setEv({ ...ev, objetivos: v })} si3 />
          </div>
          <div>
            <b>¿Has cumplido tus promesas?</b>
            {pros.length > 0 && <div class="muted" style={{ fontSize: '12px' }}>{pros.map((o) => `${o.cumplido ? '✓' : '○'} ${o.texto}`).join(' · ')}</div>}
            <Opciones valor={ev.promesas} set={(v) => setEv({ ...ev, promesas: v })} si3 />
          </div>
          {conAhorroPrevio && (
            <div>
              <b>¿Has mantenido intacto el ahorro {mes.opcion === 'C' ? 'previsto' : 'previo'}?</b>
              <Opciones valor={ev.ahorro} set={(v) => setEv({ ...ev, ahorro: v })} si3={false} />
            </div>
          )}
          <label class="etq" for="reflexion">Reflexión (libre)</label>
          <textarea id="reflexion" class="campo" rows={4} value={reflexion} onInput={(e) => setReflexion((e.target as HTMLTextAreaElement).value)}
            placeholder="¿Qué ha ido bien? ¿Qué cambiarías el mes que viene?" />
        </>
      )}

      {paso === 3 && (
        <>
          <div class="tarjeta pad" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div class="fila"><span>Saldo final</span><Euros c={saldo} /></div>
            {reparto.map((p) => (
              <div class="fila" key={p.destination}><span class="muted">{[...SOBRANTE, ...DEFICIT].find(([k]) => k === p.destination)?.[1]}</span><Euros c={p.amount} /></div>
            ))}
            <div class="fila quedan" style={{ fontWeight: 600 }}><span>Ahorro del mes</span><Euros c={ahorroPrevisto} /></div>
          </div>
          {!cuadra && <div class="aviso">El reparto no suma exactamente el saldo. Vuelve al paso 2.</div>}
          <div class="muted" style={{ fontSize: '13px' }}>Al confirmar, el mes queda cerrado y bloqueado. Un error descubierto después se corrige con un apunte en el mes en curso.</div>
          <button type="button" class="btn" disabled={!cuadra} onClick={confirmar}>Cerrar {MESES[mes.month - 1]}</button>
        </>
      )}

      {error && <div class="aviso" role="alert">{error}</div>}
      <div class="fila">
        <button type="button" class="btn sec" disabled={paso === 0} onClick={() => setPaso(paso - 1)}>Atrás</button>
        {paso < 3 && <button type="button" class="btn" onClick={() => setPaso(paso + 1)}>Siguiente</button>}
      </div>
    </Ventana>
  );
}
