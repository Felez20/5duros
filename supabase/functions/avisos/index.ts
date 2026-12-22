// Avisos de 五Duros (F8): preparar el mes, cerrarlo y cargo de tarjeta.
// La llama cada mañana una tarea programada (cabecera x-cron) o la app para
// mandar un aviso de prueba (con la sesión del usuario).
// Con varios Kakebos, cada persona recibe los avisos de todos los suyos; los de
// un Kakebo compartido llevan su nombre delante («Casa · Cierra enero»).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

async function config(k: string): Promise<string> {
  const { data, error } = await sb.rpc('config_privada', { clave: k });
  if (error) throw error;
  return data as string;
}

// Fechas como texto AAAA-MM-DD en la hora de Madrid.
function hoyMadrid(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function primerLunes(y: number, m: number): string {
  const d = new Date(Date.UTC(y, m - 1, 1));
  const dow = d.getUTCDay();
  d.setUTCDate(1 + ((8 - dow) % 7));
  return d.toISOString().slice(0, 10);
}
const mesId = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`;

interface Sus { endpoint: string; user_id: string; p256dh: string; auth: string; prefs: Record<string, boolean> }
interface Msg { tipo: string; titulo: string; cuerpo: string }

async function enviar(s: Sus, titulo: string, cuerpo: string) {
  try {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ titulo, cuerpo }), { TTL: 86400 });
    return true;
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) await sb.from('avisos').delete().eq('endpoint', s.endpoint);
    return false;
  }
}

async function estadoMes(kakebo: string, id: string): Promise<string | null> {
  const { data } = await sb.from('registros').select('datos').eq('kakebo_id', kakebo).eq('tabla', 'meses').eq('id', id).maybeSingle();
  return (data?.datos as { estado?: string; borrado?: boolean } | undefined)?.borrado ? null : ((data?.datos as { estado?: string })?.estado ?? null);
}

/** Avisos de hoy para un Kakebo. */
async function avisosDe(kakebo: string, hoy: string): Promise<Msg[]> {
  const [y, m] = hoy.split('-').map(Number);
  const prev = m === 1 ? [y - 1, 12] : [y, m - 1];
  const mensajes: Msg[] = [];
  if (hoy === primerLunes(y, m)) {
    const ePrev = await estadoMes(kakebo, mesId(prev[0], prev[1]));
    const eAct = await estadoMes(kakebo, mesId(y, m));
    if (ePrev === 'abierto') mensajes.push({ tipo: 'cerrar', titulo: `Cierra ${MESES[prev[1] - 1]}`, cuerpo: 'Ha terminado el mes: repártelo y responde la evaluación.' });
    if (eAct !== 'abierto' && eAct !== 'cerrado') mensajes.push({ tipo: 'preparar', titulo: `Hoy empieza ${MESES[m - 1]}`, cuerpo: 'Prepara el mes: ingresos, gastos fijos y ahorro.' });
  }
  const { data: compras } = await sb.from('registros').select('datos').eq('kakebo_id', kakebo).eq('tabla', 'compras').eq('borrado', false);
  for (const c of compras ?? []) {
    const d = c.datos as { estado: string; diaCargo: string; concepto: string; tarjeta: string };
    if (d.estado === 'pendiente' && d.diaCargo === hoy) mensajes.push({ tipo: 'tarjeta', titulo: 'Cargo de tarjeta hoy', cuerpo: `${d.concepto}${d.tarjeta ? ' · ' + d.tarjeta : ''}: decide cómo lo pagas.` });
  }
  return mensajes;
}

Deno.serve(async (req) => {
  webpush.setVapidDetails('https://felez20.github.io/5duros/', await config('vapid_publica'), await config('vapid_privada'));
  const cron = req.headers.get('x-cron');
  let solo: string | null = null;
  if (cron !== await config('cron')) {
    const token = (req.headers.get('authorization') ?? '').replace('Bearer ', '');
    const { data } = await sb.auth.getUser(token);
    if (!data.user) return new Response('No autorizado', { status: 401 });
    solo = data.user.id;
  }
  let q = sb.from('avisos').select('*');
  if (solo) q = q.eq('user_id', solo);
  const { data: subs, error } = await q;
  if (error) return new Response(error.message, { status: 500 });

  if (solo) {
    let n = 0;
    for (const s of subs as Sus[]) if (await enviar(s, '五Duros', 'Los avisos funcionan en este dispositivo.')) n++;
    return Response.json({ enviados: n });
  }

  const hoy = hoyMadrid();
  const porUsuario = new Map<string, Sus[]>();
  for (const s of subs as Sus[]) porUsuario.set(s.user_id, [...(porUsuario.get(s.user_id) ?? []), s]);
  if (porUsuario.size === 0) return Response.json({ hoy, enviados: 0 });

  // Kakebos de cada persona con avisos, y los avisos de cada Kakebo (una sola vez).
  const { data: miembros, error: e2 } = await sb.from('miembros')
    .select('user_id, kakebo_id, kakebos(nombre, compartido)').in('user_id', [...porUsuario.keys()]);
  if (e2) return new Response(e2.message, { status: 500 });
  const cache = new Map<string, Promise<Msg[]>>();
  let enviados = 0;
  for (const mb of (miembros ?? []) as unknown as { user_id: string; kakebo_id: string; kakebos: { nombre: string; compartido: boolean } }[]) {
    if (!cache.has(mb.kakebo_id)) cache.set(mb.kakebo_id, avisosDe(mb.kakebo_id, hoy));
    const prefijo = mb.kakebos?.compartido ? `${mb.kakebos.nombre} · ` : '';
    for (const msg of await cache.get(mb.kakebo_id)!) {
      for (const s of porUsuario.get(mb.user_id) ?? []) {
        if (s.prefs?.[msg.tipo] !== false && await enviar(s, prefijo + msg.titulo, msg.cuerpo)) enviados++;
      }
    }
  }
  return Response.json({ hoy, enviados });
});
