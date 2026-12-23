/**
 * Selector de Kakebo (14_CUENTAS_Y_KAKEBO_COMPARTIDO): el nombre del Kakebo
 * abierto, con su color, y al tocarlo la lista para cambiar. Solo aparece si
 * la cuenta tiene más de un Kakebo.
 */
import { useEffect, useState } from 'preact/hooks';
import { colorDe, nombreVisible } from '../data/kakebos';
import { Ventana } from './piezas';
import { useNube, type ServicioNube } from './servicio';

export function SelectorKakebo({ srv }: { srv: ServicioNube }) {
  const e = useNube(srv);
  const [abrir, setAbrir] = useState(false);
  const actual = e.kakebos.find((k) => k.id === e.kakebo);
  const visible = e.kakebos.length > 1 && !!actual;

  // El color del Kakebo abierto marca la cabecera, para saber siempre dónde se apunta.
  useEffect(() => {
    const raiz = document.documentElement.style;
    if (visible && actual) raiz.setProperty('--kakebo', colorDe(actual));
    else raiz.removeProperty('--kakebo');
  }, [visible, actual?.id, actual?.color]);

  if (!visible || !actual) return null;
  return (
    <>
      <button type="button" class="kakebo-btn" onClick={() => setAbrir(true)} aria-haspopup="dialog"
        aria-label={`Kakebo abierto: ${nombreVisible(actual)}. Cambiar de Kakebo`}>
        <span class="kakebo-punto" style={{ background: colorDe(actual) }} aria-hidden="true" />
        <span class="kakebo-nombre">{nombreVisible(actual)}</span>
        <span aria-hidden="true" class="muted">▾</span>
      </button>
      {abrir && (
        <Ventana titulo="Kakebos" onCerrar={() => setAbrir(false)}>
          <div class="muted" style={{ fontSize: '13px' }}>Cada Kakebo lleva sus propias cuentas: presupuesto, gastos, hucha y cierre de mes.</div>
          {e.kakebos.map((k) => (
            <button type="button" key={k.id} class="item" aria-current={k.id === e.kakebo ? 'true' : undefined}
              onClick={() => { setAbrir(false); srv.cambiarKakebo(k.id); }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span class="kakebo-punto" style={{ background: colorDe(k) }} aria-hidden="true" />
                <span>
                  <b>{nombreVisible(k)}</b>
                  <small class="muted" style={{ display: 'block' }}>
                    {k.compartido ? `Compartido: ${k.miembros.map((m) => m.nombre).join(' y ')}` : 'Solo lo ves tú'}
                  </small>
                </span>
              </span>
              {k.id === e.kakebo && <span class="muted">Abierto</span>}
            </button>
          ))}
        </Ventana>
      )}
    </>
  );
}
