// Estado del visor en el fragmento de la URL, para compartir la vista tal cual.
import type { Sensor } from '../datos/tipos';
import type { Familia } from '../datos/variables';

export interface Estado {
  zona: string;
  sensor: Sensor;
  familia: Familia;
  variable?: string;
  dia?: string;
  opacidad: number;          // 0–1
  base: 'satelite' | 'claro' | 'oscuro';
  vista?: [number, number, number]; // lon, lat, zoom
  min?: number; max?: number;       // límites propios de la escala
  cortina?: { sensor?: Sensor; familia?: Familia };
  obs?: boolean;             // capa de n.º de observaciones
  mes?: string;              // AAAA-MM del historial; ausente = el mes publicado
}

const FAMILIAS: Familia[] = ['turbidez', 'sedimentos', 'clorofila', 'ndci', 'luz', 'sargazo'];
const SENSORES: Sensor[] = ['S2', 'Landsat', 'OLCI', 'Fusion'];
const BASES = ['satelite', 'claro', 'oscuro'] as const;

export const POR_DEFECTO: Estado = { zona: 'ponce_guayanilla', sensor: 'S2', familia: 'turbidez', opacidad: 0.9, base: 'oscuro' };

const num = (s: string | null) => (s !== null && s !== '' && Number.isFinite(Number(s)) ? Number(s) : undefined);

export function leerEstado(hash: string, zonas: string[]): Estado {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const e: Estado = { ...POR_DEFECTO };
  const z = p.get('z'); if (z && zonas.includes(z)) e.zona = z;
  const s = p.get('s') as Sensor; if (SENSORES.includes(s)) e.sensor = s;
  const v = p.get('v') as Familia; if (FAMILIAS.includes(v)) e.familia = v;
  const a = p.get('a'); if (a && /^[\w]+$/.test(a)) e.variable = a;
  const d = p.get('d'); if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) e.dia = d;
  const o = num(p.get('o')); if (o !== undefined) e.opacidad = Math.min(1, Math.max(0, o));
  const b = p.get('b') as Estado['base']; if (BASES.includes(b)) e.base = b;
  const m = (p.get('m') ?? '').split(',').map(Number);
  if (m.length === 3 && m.every(Number.isFinite) && Math.abs(m[0]) <= 180 && Math.abs(m[1]) <= 85 && m[2] >= 0 && m[2] <= 22) e.vista = [m[0], m[1], m[2]];
  const mn = num(p.get('min')), mx = num(p.get('max'));
  if (mn !== undefined && mx !== undefined && mx > mn) { e.min = mn; e.max = mx; }
  const cs = p.get('cs') as Sensor, cv = p.get('cv') as Familia;
  if (SENSORES.includes(cs) || FAMILIAS.includes(cv)) e.cortina = { sensor: SENSORES.includes(cs) ? cs : undefined, familia: FAMILIAS.includes(cv) ? cv : undefined };
  if (p.get('obs') === '1') e.obs = true;
  const mes = p.get('mes'); if (mes && /^\d{4}-\d{2}$/.test(mes)) e.mes = mes;
  return e;
}

export function escribirEstado(e: Estado): string {
  const p = new URLSearchParams();
  p.set('z', e.zona); p.set('s', e.sensor); p.set('v', e.familia);
  if (e.variable) p.set('a', e.variable);
  if (e.dia) p.set('d', e.dia);
  if (e.opacidad !== POR_DEFECTO.opacidad) p.set('o', String(Math.round(e.opacidad * 100) / 100));
  if (e.base !== POR_DEFECTO.base) p.set('b', e.base);
  if (e.vista) p.set('m', e.vista.map((v, i) => v.toFixed(i === 2 ? 2 : 5)).join(','));
  if (e.min !== undefined && e.max !== undefined) { p.set('min', String(e.min)); p.set('max', String(e.max)); }
  if (e.cortina?.sensor) p.set('cs', e.cortina.sensor);
  if (e.cortina?.familia) p.set('cv', e.cortina.familia);
  if (e.obs) p.set('obs', '1');
  if (e.mes) p.set('mes', e.mes);
  return '#' + p.toString();
}
