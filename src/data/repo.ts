/**
 * Operaciones sobre los datos. Toda escritura valida con las reglas del núcleo
 * (RN2, RN3) y nunca borra registros: los marca (A3).
 */
import { liveQuery } from 'dexie';
import { useEffect, useState } from 'preact/hooks';
import {
  RuleError,
  billAdjustment,
  computeMonthResult,
  validateDistribution,
  validateExpense,
  validatePiggyWithdrawal,
  type Category,
  type DestinationPart,
} from '../core/month';
import { kakeboMonth, monthOfDate, type LocalDate } from '../core/calendar';
import { assertPositive, type Cents } from '../core/money';
import {
  ahorroDe,
  arrastreDesde,
  budgetDeBorrador,
  fijosDe,
  fijosParaBorrador,
  ingresosNormales,
  mesAnterior,
  mesSiguiente,
  presupuestoDe,
  refDeMes,
  saldoHucha,
  salidasHucha,
  type Datos,
} from './cuentas';
import { CONCEPTOS_INICIALES } from './seed';
import {
  KAKEBO_ID,
  KakeboDB,
  newId,
  nowIso,
  type Ajustes,
  type Anio,
  type Imprevisto,
  type EstimarFijo,
  type FrecuenciaFijo,
  type ConceptScope,
  type Concepto,
  type Gasto,
  type GastoOrigen,
  type Mes,
  type MesId,
  type Synced,
  type Cierre,
  type DestinoInesperado,
  type Respuesta3,
  mesId,
} from './db';

let autorActual: string | undefined;
/** Cuenta con la que se apunta en este dispositivo (null sin cuenta). */
export function ponerAutor(id: string | null): void { autorActual = id ?? undefined; }

function base(): Synced {
  const t = nowIso();
  return { id: newId(), kakebo_id: KAKEBO_ID, creado: t, modificado: t, borrado: false, ...(autorActual ? { autor: autorActual } : {}) };
}

/** Los ajustes son de la persona en este dispositivo, sea cual sea el Kakebo abierto. */
const K_AJUSTES = '5duros-ajustes';
function ajustesGuardados(): Ajustes | null {
  try { const v = localStorage.getItem(K_AJUSTES); return v ? (JSON.parse(v) as Ajustes) : null; } catch { return null; }
}
function recordarAjustes(a: Ajustes): void {
  try { localStorage.setItem(K_AJUSTES, JSON.stringify(a)); } catch { /* sin localStorage (pruebas): solo en la base de datos */ }
}

export const CONCEPTO_DIFERENCIA = 'Diferencia de factura';
export const CONCEPTO_CREDITO = 'Créditos y deudas';
export const CONCEPTO_CARGO = 'Cargo de tarjeta';
export const CONCEPTO_IMPREVISTOS = 'Imprevistos previstos';

export const AJUSTES_INICIALES: Ajustes = {
  id: 'dispositivo',
  idioma: 'es',
  apariencia: 'auto',
  redondeo: false,
  presupuestoPrueba: null,
  modoPrueba: true,
};

export class Repo {
  constructor(public readonly db: KakeboDB) {}

  /** Crea los conceptos iniciales la primera vez. */
  async init(): Promise<void> {
    await this.db.transaction('rw', this.db.conceptos, this.db.ajustes, async () => {
      if ((await this.db.conceptos.count()) === 0) {
        const t = nowIso();
        const rows: Concepto[] = [];
        for (const [ambito, nombres] of Object.entries(CONCEPTOS_INICIALES)) {
          nombres.forEach((nombre, orden) =>
            rows.push({
              id: newId(), kakebo_id: KAKEBO_ID, creado: t, modificado: t, borrado: false,
              nombre, ambito: ambito as ConceptScope, orden, oculto: false, vigilado: false,
            }),
          );
        }
        await this.db.conceptos.bulkAdd(rows);
      }
      const propios = ajustesGuardados();
      const aqui = await this.db.ajustes.get('dispositivo');
      if (propios) await this.db.ajustes.put(propios);
      else if (aqui) recordarAjustes(aqui);
      else await this.db.ajustes.put(AJUSTES_INICIALES);
    });
  }

  // ───── Conceptos (RN3, F10.1) ─────

  async conceptos(): Promise<Concepto[]> {
    const all = await this.db.conceptos.toArray();
    return all.filter((c) => !c.borrado).sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'));
  }

  async crearConcepto(nombre: string, ambito: ConceptScope, nombreCatalan?: string): Promise<Concepto> {
    const { limpio, nombreCa } = nombresConcepto(nombre, nombreCatalan);
    const existentes = (await this.conceptos()).filter((c) => c.ambito === ambito);
    if (existentes.some((c) => c.nombre.toLocaleLowerCase('es') === limpio.toLocaleLowerCase('es'))) {
      throw new RuleError('RN3', 'ya existe un concepto con ese nombre en esta categoría');
    }
    const t = nowIso();
    const c: Concepto = {
      id: newId(), kakebo_id: KAKEBO_ID, creado: t, modificado: t, borrado: false,
      nombre: limpio, ambito, orden: existentes.length, oculto: false, vigilado: false,
      ...(nombreCa ? { nombreCa } : {}),
    };
    await this.db.conceptos.add(c);
    return c;
  }

  async renombrarConcepto(id: string, nombre: string, nombreCatalan?: string): Promise<void> {
    const { limpio, nombreCa } = nombresConcepto(nombre, nombreCatalan);
    await this.db.conceptos.update(id, { nombre: limpio, nombreCa, modificado: nowIso() });
  }

  /** Un concepto oculto deja de ofrecerse pero conserva su historial (RN3). */
  /** Seguimiento de conceptos (F6.1): sin límite; no cambia ningún total (RN11). */
  async vigilarConcepto(id: string, vigilado: boolean): Promise<void> {
    await this.db.conceptos.update(id, { vigilado, modificado: nowIso() });
  }

  async ocultarConcepto(id: string, oculto: boolean): Promise<void> {
    await this.db.conceptos.update(id, { oculto, modificado: nowIso() });
  }

  async moverConcepto(id: string, delta: -1 | 1): Promise<void> {
    const c = await this.db.conceptos.get(id);
    if (!c) return;
    const hermanos = (await this.conceptos()).filter((x) => x.ambito === c.ambito);
    const i = hermanos.findIndex((x) => x.id === id);
    const j = i + delta;
    if (j < 0 || j >= hermanos.length) return;
    [hermanos[i], hermanos[j]] = [hermanos[j], hermanos[i]];
    const t = nowIso();
    await this.db.transaction('rw', this.db.conceptos, async () => {
      for (let k = 0; k < hermanos.length; k++) {
        if (hermanos[k].orden !== k) await this.db.conceptos.update(hermanos[k].id, { orden: k, modificado: t });
      }
    });
  }

  // ───── Gastos (RN2, F3.1, F3.3) ─────

  async gastos(): Promise<Gasto[]> {
    return (await this.db.gastos.toArray()).filter((g) => !g.borrado);
  }

  async apuntarGasto(input: {
    fecha: string; importe: number; concepto_id: string; descripcion?: string; origen?: GastoOrigen;
  }): Promise<Gasto> {
    const concepto = await this.db.conceptos.get(input.concepto_id);
    if (!concepto || concepto.borrado || concepto.ambito === 'fijo') throw new RuleError('RN2', 'falta el concepto');
    await this.comprobarAbierto(input.fecha);
    const categoria = concepto.ambito as Category;
    validateExpense({ date: input.fecha, amount: input.importe, category: categoria, concept: concepto.nombre });
    const g: Gasto = {
      ...base(),
      fecha: input.fecha, importe: input.importe, categoria, concepto_id: concepto.id,
      descripcion: (input.descripcion ?? '').trim(), origen: input.origen ?? 'manual',
    };
    await this.db.gastos.add(g);
    return g;
  }

  async editarGasto(id: string, cambios: { fecha: string; importe: number; concepto_id: string; descripcion: string }): Promise<void> {
    const concepto = await this.db.conceptos.get(cambios.concepto_id);
    if (!concepto || concepto.ambito === 'fijo') throw new RuleError('RN2', 'falta el concepto');
    const antes = await this.db.gastos.get(id);
    if (antes) await this.comprobarAbierto(antes.fecha);
    await this.comprobarAbierto(cambios.fecha);
    const categoria = concepto.ambito as Category;
    validateExpense({ date: cambios.fecha, amount: cambios.importe, category: categoria, concept: concepto.nombre });
    await this.db.gastos.update(id, { ...cambios, descripcion: cambios.descripcion.trim(), categoria, modificado: nowIso() });
  }

  /** Borrar = marcar, para que no reaparezca al sincronizar (A3). */
  async borrarGasto(id: string): Promise<void> {
    const g = await this.db.gastos.get(id);
    if (g) await this.comprobarAbierto(g.fecha);
    await this.db.gastos.update(id, { borrado: true, modificado: nowIso() });
  }

  /** Un mes cerrado queda bloqueado (RN14). */
  async comprobarAbierto(fecha: LocalDate): Promise<void> {
    const r = monthOfDate(fecha);
    const m = await this.db.meses.get(mesId(r.year, r.month));
    if (m && m.estado === 'cerrado') {
      throw new RuleError('RN14', 'ese mes está cerrado; corrige con un apunte en el mes en curso');
    }
  }

  async conceptoSistema(nombre: string, ambito: Category | 'fijo'): Promise<string> {
    const c = (await this.conceptos()).find((x) => x.ambito === ambito && x.nombre === nombre);
    if (c) return c.id;
    const t = nowIso();
    // Id fijo: si dos dispositivos lo crean sin conexión, la nube los une en uno.
    const id = `sis-${ambito}-${nombre.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase()}`;
    await this.db.conceptos.put({ id, kakebo_id: KAKEBO_ID, creado: t, modificado: t, borrado: false, nombre, ambito, orden: 99, oculto: true, vigilado: false });
    return id;
  }

  // ───── Datos para las cuentas ─────

  async datos(): Promise<Datos> {
    const [meses, ingresos, fijos, cierres, hucha, gastos, conceptos] = await Promise.all([
      this.db.meses.toArray(), this.db.ingresos.toArray(), this.db.fijos.toArray(), this.db.cierres.toArray(),
      this.db.hucha.toArray(), this.gastos(), this.db.conceptos.toArray(),
    ]);
    const nombre = new Map(conceptos.map((c) => [c.id, c.nombre]));
    return {
      meses: meses.filter((m) => !m.borrado), ingresos, fijos, cierres, hucha,
      expenses: gastos.map((g) => ({ date: g.fecha, amount: g.importe, category: g.categoria, concept: nombre.get(g.concepto_id) ?? '' })),
    };
  }

  // ───── Preparar el mes (F2.1 a F2.6) ─────

  /** Crea el borrador copiando el mes anterior (DS7, F2.1). */
  async prepararMes(year: number, month: number): Promise<Mes> {
    const id = mesId(year, month);
    const existe = await this.db.meses.get(id);
    if (existe && !existe.borrado) return existe;
    const prevId = mesAnterior(id);
    const prev = await this.db.meses.get(prevId);
    if (prev && !prev.borrado && prev.estado !== 'cerrado') {
      throw new RuleError('RN8', 'antes de preparar este mes hay que cerrar el anterior');
    }
    const d = await this.datos();
    const km = kakeboMonth(year, month);
    const mes: Mes = {
      ...base(), id, year, month, estado: 'borrador',
      opcion: prev?.opcion ?? 'A', ahorroPrevio: prev?.ahorroPrevio ?? null, gastoSemanal: prev?.gastoSemanal ?? null,
      arrastre: prev ? arrastreDesde(d, prevId) : 0, paso: 0,
    };
    await this.db.transaction('rw', [this.db.meses, this.db.ingresos, this.db.fijos, this.db.compras], async () => {
      await this.db.meses.put(mes);
      if (prev) {
        for (const i of ingresosNormales(d, prevId)) {
          await this.db.ingresos.add({ ...base(), mes_id: id, fecha: km.start, concepto: i.concepto, importe: i.importe, origen: 'normal', destino: null });
        }
      }
      // Gastos fijos: mensuales del mes anterior y los de cada 2 meses de hace dos (F2.1)
      for (const f of fijosParaBorrador(d, id)) {
        await this.db.fijos.add({ ...base(), mes_id: id, ...f, real: null, gasto_diferencia_id: null, compra_id: null });
      }
      // Ingresos inesperados guardados para este mes (RN13)
      for (const i of d.ingresos.filter((x) => !x.borrado && x.origen === 'inesperado' && x.destino === 'mes_siguiente' && x.mes_id === prevId)) {
        await this.db.ingresos.add({ ...base(), mes_id: id, fecha: km.start, concepto: `${i.concepto} (inesperado)`, importe: i.importe, origen: 'normal', destino: null });
      }
    });
    // Cargos de tarjeta enviados a gastos fijos de este mes (F4.2)
    for (const c of await this.db.compras.toArray()) {
      if (!c.borrado && c.resolucion === 'fijo' && c.mes_destino === id) await this.anadirFijoDeCompra(id, c.id, c.importe + c.interes, c.concepto);
    }
    // Imprevistos previstos para este mes (RN10)
    for (const im of await this.db.imprevistos.where('anio').equals(year).toArray()) {
      if (!im.borrado && im.month === month) await this.ponerImprevistoEnMes(im);
    }
    return mes;
  }

  private async anadirFijoDeCompra(id: MesId, compraId: string, importe: Cents, _concepto: string): Promise<void> {
    const ya = (await this.db.fijos.where('mes_id').equals(id).toArray()).some((f) => f.compra_id === compraId && !f.borrado);
    if (ya) return;
    const conceptoId = await this.conceptoSistema(CONCEPTO_CREDITO, 'fijo');
    await this.db.fijos.add({ ...base(), mes_id: id, concepto_id: conceptoId, importe, tipo: 'invariable', real: null, gasto_diferencia_id: null, compra_id: compraId });
  }

  private async mesEditable(id: MesId, permitir: ('borrador' | 'abierto')[] = ['borrador']): Promise<Mes> {
    const m = await this.db.meses.get(id);
    if (!m || m.borrado) throw new RuleError('RN5', 'el mes no existe');
    if (!permitir.includes(m.estado as 'borrador' | 'abierto')) throw new RuleError('RN14', 'este mes ya no se puede cambiar');
    return m;
  }

  async guardarIngreso(mes: MesId, ingreso: { id?: string; concepto: string; importe: Cents; fecha?: LocalDate }): Promise<void> {
    await this.mesEditable(mes);
    if (!ingreso.concepto.trim()) throw new RuleError('RN4', 'el ingreso necesita un concepto');
    if (!(ingreso.importe > 0)) throw new RuleError('RN2', 'el importe debe ser mayor que cero');
    const { year, month } = refDeMes(mes);
    if (ingreso.id) {
      await this.db.ingresos.update(ingreso.id, { concepto: ingreso.concepto.trim(), importe: ingreso.importe, modificado: nowIso() });
    } else {
      await this.db.ingresos.add({ ...base(), mes_id: mes, fecha: ingreso.fecha ?? kakeboMonth(year, month).start, concepto: ingreso.concepto.trim(), importe: ingreso.importe, origen: 'normal', destino: null });
    }
  }

  async guardarFijo(mes: MesId, fijo: { id?: string; concepto_id: string; importe: Cents; tipo: 'invariable' | 'estimado'; frecuencia?: FrecuenciaFijo; estimar?: EstimarFijo }): Promise<void> {
    await this.mesEditable(mes);
    if (!(fijo.importe > 0)) throw new RuleError('RN2', 'el importe debe ser mayor que cero');
    // Frecuencia y forma de estimar solo tienen sentido en los estimados
    const extra = fijo.tipo === 'estimado'
      ? { frecuencia: fijo.frecuencia ?? 'mensual', estimar: fijo.estimar ?? 'media3' }
      : { frecuencia: undefined, estimar: undefined };
    if (fijo.id) {
      await this.db.fijos.update(fijo.id, { concepto_id: fijo.concepto_id, importe: fijo.importe, tipo: fijo.tipo, ...extra, modificado: nowIso() });
    } else {
      await this.db.fijos.add({ ...base(), mes_id: mes, concepto_id: fijo.concepto_id, importe: fijo.importe, tipo: fijo.tipo, ...extra, real: null, gasto_diferencia_id: null, compra_id: null });
    }
  }

  async quitarLinea(tabla: 'ingresos' | 'fijos' | 'objetivos' | 'dias' | 'notas', id: string): Promise<void> {
    const t = this.db[tabla] as unknown as { get: (id: string) => Promise<{ mes_id: MesId } | undefined>; update: (id: string, c: object) => Promise<number> };
    const row = await t.get(id);
    if (!row) return;
    if (tabla === 'ingresos' || tabla === 'fijos') await this.mesEditable(row.mes_id);
    await t.update(id, { borrado: true, modificado: nowIso() });
  }

  async elegirOpcion(mes: MesId, opcion: 'A' | 'B' | 'C', valor: Cents | null): Promise<void> {
    await this.mesEditable(mes);
    await this.db.meses.update(mes, {
      opcion,
      ahorroPrevio: opcion === 'B' ? valor : null,
      gastoSemanal: opcion === 'C' ? valor : null,
      modificado: nowIso(),
    });
  }

  async pasoMes(mes: MesId, paso: number): Promise<void> {
    await this.db.meses.update(mes, { paso, modificado: nowIso() });
  }

  async guardarObjetivo(mes: MesId, o: { id?: string; tipo: 'objetivo' | 'promesa'; texto: string }): Promise<void> {
    const texto = o.texto.trim();
    if (!texto) throw new RuleError('F2.6', 'escribe el texto');
    if (o.id) {
      await this.db.objetivos.update(o.id, { texto, modificado: nowIso() });
      return;
    }
    const ya = (await this.db.objetivos.where('mes_id').equals(mes).toArray()).filter((x) => !x.borrado && x.tipo === o.tipo);
    if (ya.length >= 3) throw new RuleError('F2.6', `como máximo 3 ${o.tipo === 'objetivo' ? 'objetivos' : 'promesas'}`);
    await this.db.objetivos.add({ ...base(), mes_id: mes, tipo: o.tipo, texto, cumplido: false });
  }

  async marcarObjetivo(id: string, cumplido: boolean): Promise<void> {
    await this.db.objetivos.update(id, { cumplido, modificado: nowIso() });
  }

  /** Confirma el mes: calcula ①, ② y ④ y lo abre (F2.5). */
  async confirmarMes(mes: MesId): Promise<void> {
    const m = await this.mesEditable(mes);
    const anterior = await this.db.meses.get(mesAnterior(mes));
    const prev = anterior && !anterior.borrado ? anterior : undefined; // un mes borrado no cuenta
    if (prev && prev.estado !== 'cerrado') throw new RuleError('RN8', 'antes hay que cerrar el mes anterior');
    const d = await this.datos();
    const arrastre = prev ? arrastreDesde(d, prev.id) : 0;
    budgetDeBorrador(d, { ...m, arrastre }); // valida RN6 y RN20
    await this.db.meses.update(mes, { estado: 'abierto', arrastre, modificado: nowIso() });
  }

  // ───── Durante el mes ─────

  /** Ingreso inesperado (RN13): no cambia el ④ actual. */
  async apuntarIngresoInesperado(input: { fecha: LocalDate; concepto: string; importe: Cents; destino: DestinoInesperado }): Promise<void> {
    if (!input.concepto.trim()) throw new RuleError('RN4', 'el ingreso necesita un concepto');
    if (!(input.importe > 0)) throw new RuleError('RN2', 'el importe debe ser mayor que cero');
    await this.comprobarAbierto(input.fecha);
    const r = monthOfDate(input.fecha);
    const id = mesId(r.year, r.month);
    await this.db.ingresos.add({ ...base(), mes_id: id, fecha: input.fecha, concepto: input.concepto.trim(), importe: input.importe, origen: 'inesperado', destino: input.destino });
    if (input.destino === 'hucha') {
      await this.db.hucha.add({ ...base(), fecha: input.fecha, importe: input.importe, origen: 'ingreso_inesperado', mes_id: id });
    }
    if (input.destino === 'mes_siguiente') {
      const sig = await this.db.meses.get(mesSiguiente(id));
      if (sig && sig.estado === 'borrador') {
        const { year, month } = refDeMes(sig.id);
        await this.db.ingresos.add({ ...base(), mes_id: sig.id, fecha: kakeboMonth(year, month).start, concepto: `${input.concepto.trim()} (inesperado)`, importe: input.importe, origen: 'normal', destino: null });
      }
    }
  }

  /** Factura real de un gasto fijo estimado (RN15). */
  async facturaReal(fijoId: string, real: Cents, hoy: LocalDate): Promise<'igual' | 'mayor' | 'menor'> {
    const f = await this.db.fijos.get(fijoId);
    if (!f) throw new RuleError('RN15', 'gasto fijo no encontrado');
    await this.mesEditable(f.mes_id, ['abierto']);
    const adj = billAdjustment(f.importe, real);
    if (f.gasto_diferencia_id) await this.db.gastos.update(f.gasto_diferencia_id, { borrado: true, modificado: nowIso() });
    let gastoId: string | null = null;
    if (adj.kind === 'mayor') {
      const { year, month } = refDeMes(f.mes_id);
      const km = kakeboMonth(year, month);
      const fecha = hoy < km.start ? km.start : hoy > km.end ? km.end : hoy;
      const conceptoId = await this.conceptoSistema(CONCEPTO_DIFERENCIA, 'extras');
      const g = await this.apuntarGasto({ fecha, importe: adj.extraExpense, concepto_id: conceptoId, origen: 'diferencia_factura', descripcion: '' });
      gastoId = g.id;
    }
    await this.db.fijos.update(fijoId, { real, gasto_diferencia_id: gastoId, modificado: nowIso() });
    return adj.kind;
  }

  /** Sacar dinero de la hucha al presupuesto del mes en curso (DOC2). */
  async sacarDeHucha(fecha: LocalDate, importe: Cents): Promise<void> {
    const r = monthOfDate(fecha);
    const id = mesId(r.year, r.month);
    await this.mesEditable(id, ['abierto']);
    const d = await this.datos();
    validatePiggyWithdrawal(d.hucha.filter((h) => !h.borrado).map((h) => ({ amount: h.importe })), importe);
    await this.db.hucha.add({ ...base(), fecha, importe: -importe, origen: 'salida', mes_id: id });
  }

  // ───── Tarjeta de crédito (RN7, F4.1, F4.2) ─────

  async apuntarCompra(c: { fecha: LocalDate; tarjeta: string; concepto: string; diaCargo: LocalDate; interes: Cents; importe: Cents }): Promise<void> {
    if (!c.concepto.trim()) throw new RuleError('F4.1', 'la compra necesita un concepto');
    if (!(c.importe > 0)) throw new RuleError('RN2', 'el importe debe ser mayor que cero');
    if (c.diaCargo < c.fecha) throw new RuleError('F4.1', 'el día de cargo no puede ser anterior a la compra');
    await this.db.compras.add({ ...base(), ...c, tarjeta: c.tarjeta.trim(), concepto: c.concepto.trim(), estado: 'pendiente', resolucion: null, mes_destino: null });
  }

  /** Resolver el cargo: gasto extra en el diario de hoy, o gasto fijo del mes siguiente. */
  async resolverCompra(id: string, como: 'gasto' | 'fijo', hoy: LocalDate): Promise<void> {
    const c = await this.db.compras.get(id);
    if (!c || c.estado === 'resuelta') return;
    const total = c.importe + c.interes;
    if (como === 'gasto') {
      const conceptoId = await this.conceptoSistema(CONCEPTO_CARGO, 'extras');
      await this.apuntarGasto({ fecha: hoy, importe: total, concepto_id: conceptoId, descripcion: `${c.concepto}${c.tarjeta ? ' · ' + c.tarjeta : ''}`, origen: 'cargo_credito' });
      await this.db.compras.update(id, { estado: 'resuelta', resolucion: 'gasto', mes_destino: null, modificado: nowIso() });
      return;
    }
    const r = monthOfDate(hoy);
    const destino = mesSiguiente(mesId(r.year, r.month));
    const sig = await this.db.meses.get(destino);
    if (sig && sig.estado !== 'borrador') throw new RuleError('F4.2', 'el mes siguiente ya está confirmado; apúntalo como gasto');
    await this.db.compras.update(id, { estado: 'resuelta', resolucion: 'fijo', mes_destino: destino, modificado: nowIso() });
    if (sig) await this.anadirFijoDeCompra(destino, id, total, c.concepto);
  }

  async borrarCompra(id: string): Promise<void> {
    const c = await this.db.compras.get(id);
    if (!c || c.estado === 'resuelta') throw new RuleError('F4.1', 'una compra ya resuelta no se borra');
    await this.db.compras.update(id, { borrado: true, modificado: nowIso() });
  }

  // ───── Calendario y notas (F2.7) ─────

  async marcarDia(mes: MesId, fecha: LocalDate, tipo: 'festivo' | 'vacaciones' | 'celebracion', texto: string): Promise<void> {
    await this.db.dias.add({ ...base(), mes_id: mes, fecha, tipo, texto: texto.trim() });
  }

  async guardarNota(mes: MesId, texto: string, esTarea: boolean): Promise<void> {
    if (!texto.trim()) return;
    await this.db.notas.add({ ...base(), mes_id: mes, texto: texto.trim(), esTarea, hecha: false });
  }

  async marcarNota(id: string, hecha: boolean): Promise<void> {
    await this.db.notas.update(id, { hecha, modificado: nowIso() });
  }

  // ───── Cerrar el mes (F5.1 a F5.5, RN8, RN14, RN17) ─────

  async cerrarMes(mes: MesId, input: {
    reparto: DestinationPart[];
    evaluacion: { objetivos: Respuesta3 | null; promesas: Respuesta3 | null; ahorro: 'si' | 'no' | null };
    reflexion: string;
    hoy: LocalDate;
  }): Promise<void> {
    const m = await this.mesEditable(mes, ['abierto']);
    const d = await this.datos();
    const b = presupuestoDe(d, mes)!;
    const km = kakeboMonth(m.year, m.month);
    const delMes = d.expenses.filter((e) => e.date >= km.start && e.date <= km.end);
    const r = computeMonthResult(km, b, delMes, salidasHucha(d, mes));
    const reparto = r.balance === 0 ? [] : input.reparto.filter((p) => p.amount > 0);
    if (r.balance !== 0) validateDistribution(r.balance, reparto);
    const ahorroMes = ahorroDe(d, mes, reparto);
    const cierre: Cierre = {
      ...base(), mes_id: mes, saldo: r.balance, reparto, evaluacion: input.evaluacion, reflexion: input.reflexion.trim(), confirmado: true,
      foto: {
        ingresos: b.income, fijos: b.fixed, ahorroPrevio: b.plannedSaving, disponible: b.available, gastado: r.spent,
        semanas: r.weeks.map((w) => w.spent), categorias: r.byCategory, ahorroMes, opcion: m.opcion,
      },
    };
    const huchaParte = reparto.filter((p) => p.destination === 'hucha').reduce((a, p) => a + p.amount, 0);
    await this.db.transaction('rw', [this.db.cierres, this.db.meses, this.db.hucha], async () => {
      await this.db.cierres.add(cierre);
      if (huchaParte > 0) await this.db.hucha.add({ ...base(), fecha: input.hoy < km.end ? input.hoy : km.end, importe: huchaParte, origen: 'cierre', mes_id: mes });
      await this.db.meses.update(mes, { estado: 'cerrado', modificado: nowIso() });
      const sig = await this.db.meses.get(mesSiguiente(mes));
      if (sig && sig.estado === 'borrador') {
        const p = reparto as DestinationPart[];
        const arr = p.filter((x) => x.destination === 'mes_siguiente').reduce((a, x) => a + x.amount, 0) - p.filter((x) => x.destination === 'restar_del_siguiente').reduce((a, x) => a + x.amount, 0);
        await this.db.meses.update(sig.id, { arrastre: arr, modificado: nowIso() });
      }
    });
  }

  async saldoHucha(): Promise<Cents> {
    return saldoHucha(await this.datos());
  }

  // ───── Ajustes ─────

  async ajustes(): Promise<Ajustes> {
    return (await this.db.ajustes.get('dispositivo')) ?? AJUSTES_INICIALES;
  }

  async cambiarAjustes(cambios: Partial<Omit<Ajustes, 'id'>>): Promise<void> {
    const actual = await this.ajustes();
    const nuevos = { ...actual, ...cambios };
    await this.db.ajustes.put(nuevos);
    recordarAjustes(nuevos);
  }

  /** Solo para pruebas de la iteración 2: deja la app como recién instalada. */
  async borrarTodo(): Promise<void> {
    await this.db.transaction('rw', this.db.tables, async () => {
      for (const t of this.db.tables) await t.clear();
    });
    await this.init();
  }

  // ───── Plan del año (F1.1 a F1.3, RN10) ─────

  async anio(year: number): Promise<Anio> {
    const id = String(year);
    const a = await this.db.anios.get(id);
    if (a) return a;
    const nuevo: Anio = { ...base(), id, year, compromiso: { nombre: '', firmado: null }, cuestionario: { respuestas: {}, terminado: null } };
    await this.db.anios.put(nuevo);
    return nuevo;
  }

  async firmarCompromiso(year: number, nombre: string): Promise<void> {
    if (!nombre.trim()) throw new RuleError('F1.1', 'escribe tu nombre para firmar');
    const a = await this.anio(year);
    await this.db.anios.put({ ...a, compromiso: { nombre: nombre.trim(), firmado: nowIso() }, modificado: nowIso() });
  }

  async guardarCuestionario(year: number, respuestas: Record<string, string>, terminar: boolean): Promise<void> {
    const a = await this.anio(year);
    await this.db.anios.put({ ...a, cuestionario: { respuestas, terminado: terminar ? nowIso() : a.cuestionario.terminado }, modificado: nowIso() });
  }

  async guardarMeta(anio: number, texto: string, plazo: 'corto' | 'medio'): Promise<void> {
    if (!texto.trim()) throw new RuleError('F1.3', 'escribe la meta');
    await this.db.metas.add({ ...base(), anio, texto: texto.trim(), plazo, hecha: false });
  }

  async marcarMeta(id: string, hecha: boolean): Promise<void> {
    await this.db.metas.update(id, { hecha, modificado: nowIso() });
  }

  async borrarMeta(id: string): Promise<void> {
    await this.db.metas.update(id, { borrado: true, modificado: nowIso() });
  }

  /** Guardar o cambiar una previsión de imprevisto. Si su mes está en preparación, entra ya en sus gastos fijos (RN10). */
  async guardarImprevisto(im: { id?: string; anio: number; month: number; concepto: string; importe: Cents }): Promise<void> {
    if (!im.concepto.trim()) throw new RuleError('F1.2', 'falta el concepto');
    assertPositive(im.importe);
    if (im.month < 1 || im.month > 12) throw new RuleError('F1.2', 'mes no válido');
    const antes = im.id ? await this.db.imprevistos.get(im.id) : undefined;
    const fila: Imprevisto = antes
      ? { ...antes, month: im.month, concepto: im.concepto.trim(), importe: im.importe, modificado: nowIso() }
      : { ...base(), anio: im.anio, month: im.month, concepto: im.concepto.trim(), importe: im.importe };
    await this.db.imprevistos.put(fila);
    if (antes && antes.month !== fila.month) await this.quitarImprevistoDeMes(antes);
    await this.ponerImprevistoEnMes(fila);
  }

  async borrarImprevisto(id: string): Promise<void> {
    const im = await this.db.imprevistos.get(id);
    if (!im) return;
    await this.db.imprevistos.update(id, { borrado: true, modificado: nowIso() });
    await this.quitarImprevistoDeMes(im);
  }

  private async ponerImprevistoEnMes(im: Imprevisto): Promise<void> {
    const id = mesId(im.anio, im.month);
    const m = await this.db.meses.get(id);
    if (!m || m.borrado || m.estado !== 'borrador') return; // solo entra en borradores; un mes abierto no cambia (RN5)
    const conceptoId = await this.conceptoSistema(CONCEPTO_IMPREVISTOS, 'fijo');
    const ya = (await this.db.fijos.where('mes_id').equals(id).toArray()).find((f) => f.imprevisto_id === im.id && !f.borrado);
    if (ya) await this.db.fijos.update(ya.id, { importe: im.importe, nombre: im.concepto, modificado: nowIso() });
    else await this.db.fijos.add({ ...base(), mes_id: id, concepto_id: conceptoId, importe: im.importe, tipo: 'estimado', real: null, gasto_diferencia_id: null, compra_id: null, imprevisto_id: im.id, nombre: im.concepto });
  }

  private async quitarImprevistoDeMes(im: Imprevisto): Promise<void> {
    const id = mesId(im.anio, im.month);
    const m = await this.db.meses.get(id);
    if (!m || m.estado !== 'borrador') return;
    for (const f of await this.db.fijos.where('mes_id').equals(id).toArray()) {
      if (f.imprevisto_id === im.id && !f.borrado) await this.db.fijos.update(f.id, { borrado: true, modificado: nowIso() });
    }
  }

  // ───── Copia completa (F9.5, RNF6) ─────

  /** Todos los datos (menos los ajustes del dispositivo) en un fichero JSON abierto. */
  async exportar(): Promise<CopiaCompleta> {
    const tablas: Record<string, unknown[]> = {};
    for (const t of TABLAS_COPIA) tablas[t] = await this.db.table(t).toArray();
    return { app: '5duros', version: 1, fecha: nowIso(), tablas };
  }

  /**
   * Restaura una copia: sustituye los datos de este dispositivo. Las fechas de
   * modificación pasan a ahora para que, si hay nube, la copia gane y se suba.
   */
  async importar(copia: unknown): Promise<number> {
    const c = copia as CopiaCompleta;
    if (!c || c.app !== '5duros' || c.version !== 1 || typeof c.tablas !== 'object') throw new Error('Este fichero no es una copia de 五Duros.');
    const t = nowIso();
    let n = 0;
    await this.db.transaction('rw', TABLAS_COPIA.map((x) => this.db.table(x)), async () => {
      for (const x of TABLAS_COPIA) {
        const filas = (c.tablas[x] ?? []) as Record<string, unknown>[];
        if (!Array.isArray(filas)) throw new Error('Copia dañada.');
        await this.db.table(x).clear();
        await this.db.table(x).bulkPut(filas.map((f) => ({ ...f, modificado: t })));
        n += filas.length;
      }
    });
    return n;
  }

}

/** Hook: se vuelve a calcular solo cuando cambian los datos que lee. */
export function useLive<T>(query: () => Promise<T>, deps: unknown[] = []): T | undefined {
  const [value, setValue] = useState<T | undefined>(undefined);
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: setValue, error: (e) => console.error(e) });
    return () => sub.unsubscribe();
  }, deps);
  return value;

}

export const TABLAS_COPIA = ['conceptos', 'gastos', 'meses', 'ingresos', 'fijos', 'objetivos', 'dias', 'notas', 'cierres', 'hucha', 'compras', 'anios', 'metas', 'imprevistos'] as const;
export interface CopiaCompleta { app: '5duros'; version: 1; fecha: string; tablas: Record<string, unknown[]> }

/**
 * Nombre de un concepto en castellano y, si se da, en catalán. Basta con uno:
 * si solo hay catalán, ese es el nombre en los dos idiomas.
 */
export function nombresConcepto(nombre: string, nombreCatalan?: string): { limpio: string; nombreCa: string | undefined } {
  const es = nombre.trim();
  const ca = (nombreCatalan ?? '').trim();
  const limpio = es || ca;
  if (!limpio) throw new RuleError('RN3', 'el concepto necesita un nombre');
  return { limpio, nombreCa: es && ca && ca !== es ? ca : undefined };
}
