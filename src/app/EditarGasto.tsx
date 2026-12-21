/** Editar o borrar un gasto (F3.3): fecha, importe, concepto y descripción. */
import { useState } from 'preact/hooks';
import { formatEuros, parseEuros } from '../core/money';
import type { Concepto, Gasto } from '../data/db';
import type { Repo } from '../data/repo';
import { RejillaConceptos, Ventana } from './piezas';

export function EditarGasto({ repo, gasto, conceptos, hoy, onCerrar }: {
  repo: Repo; gasto: Gasto; conceptos: Concepto[]; hoy: string; onCerrar: () => void;
}) {
  const [texto, setTexto] = useState(formatEuros(gasto.importe).replace(' €', ''));
  const [fecha, setFecha] = useState(gasto.fecha);
  const [concepto, setConcepto] = useState<string | null>(gasto.concepto_id);
  const [desc, setDesc] = useState(gasto.descripcion);
  const [error, setError] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);

  let importe = 0;
  try { importe = parseEuros(texto); } catch { importe = 0; }

  const guardar = async () => {
    try {
      if (!concepto) throw new Error('Elige un concepto');
      await repo.editarGasto(gasto.id, { fecha, importe, concepto_id: concepto, descripcion: desc });
      onCerrar();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const borrar = async () => {
    await repo.borrarGasto(gasto.id);
    onCerrar();
  };

  return (
    <Ventana titulo="Editar gasto" onCerrar={onCerrar}>
      <div style={{ display: 'flex', gap: '10px' }}>
        <div style={{ flex: 1 }}>
          <label class="etq" for="e-imp">Importe (€)</label>
          <input id="e-imp" class="campo" inputMode="decimal" value={texto} onInput={(e) => setTexto((e.target as HTMLInputElement).value)} />
        </div>
        <div style={{ flex: 1 }}>
          <label class="etq" for="e-fecha">Fecha</label>
          <input id="e-fecha" class="campo" type="date" max={hoy} value={fecha} onInput={(e) => setFecha((e.target as HTMLInputElement).value)} />
        </div>
      </div>
      <RejillaConceptos conceptos={conceptos} elegido={concepto} onElegir={setConcepto} />
      <label class="etq" for="e-desc">Descripción</label>
      <input id="e-desc" class="campo" value={desc} maxLength={120} onInput={(e) => setDesc((e.target as HTMLInputElement).value)} />
      {error && <div class="aviso" role="alert">{error}</div>}
      <button type="button" class="btn" disabled={importe <= 0 || !concepto || !fecha} onClick={guardar}>Guardar cambios</button>
      {confirmar ? (
        <div class="aviso" style={{ display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>¿Borrar este gasto?</span>
          <span style={{ display: 'flex', gap: '8px' }}>
            <button type="button" class="chip-btn" onClick={() => setConfirmar(false)}>No</button>
            <button type="button" class="btn peligro" style={{ minHeight: '36px' }} onClick={borrar}>Sí, borrar</button>
          </span>
        </div>
      ) : (
        <button type="button" class="btn peligro" onClick={() => setConfirmar(true)}>Borrar gasto</button>
      )}
    </Ventana>
  );
}
