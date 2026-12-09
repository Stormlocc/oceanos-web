// Familias de variables del visor. Los nombres de OCEANOS cambian con el sensor
// (TUR_Nechad2009_665 / _654 / _655 …), así que se agrupan por prefijo.
import umbrales from './umbrales.json';
import type { Sensor } from './tipos';

export type Familia = 'turbidez' | 'sedimentos' | 'clorofila' | 'ndci' | 'luz' | 'sargazo';
export type Idioma = 'es' | 'en';

export interface DefFamilia {
  id: Familia;
  pregunta: Record<Idioma, string>;
  nombre: Record<Idioma, string>;
  unidad: string;            // tabla propia: ACOLITE deja vacías o "various" algunas
  escala: 'log' | 'lineal';
  dominio: [number, number];
  rampa: string[];
  sensores: Sensor[];        // dónde existe
  motivo?: Record<Idioma, string>; // por qué no existe en los demás
}

export const FAMILIAS: Record<Familia, DefFamilia> = {
  turbidez: {
    id: 'turbidez',
    pregunta: { es: '¿Qué tan clara está el agua?', en: 'How clear is the water?' },
    nombre: { es: 'Turbidez', en: 'Turbidity' },
    unidad: 'FNU', escala: 'log', dominio: [0.3, 50],
    rampa: ['#0b2f5b', '#14607a', '#1f9a96', '#7cc4a0', '#d8d29a', '#c79a5a', '#8f5a2c', '#5b3214'],
    sensores: ['S2', 'Landsat', 'OLCI'],
  },
  sedimentos: {
    id: 'sedimentos',
    pregunta: { es: '¿Cuánto sedimento lleva?', en: 'How much sediment does it carry?' },
    nombre: { es: 'Sedimentos en suspensión', en: 'Suspended sediment' },
    unidad: 'g/m³', escala: 'log', dominio: [0.3, 50],
    rampa: ['#0b2f5b', '#14607a', '#1f9a96', '#7cc4a0', '#d8d29a', '#c79a5a', '#8f5a2c', '#5b3214'],
    sensores: ['S2', 'Landsat', 'OLCI'],
  },
  clorofila: {
    id: 'clorofila',
    pregunta: { es: '¿Cuánto fitoplancton hay?', en: 'How much phytoplankton is there?' },
    nombre: { es: 'Clorofila', en: 'Chlorophyll' },
    unidad: 'mg/m³', escala: 'log', dominio: [0.05, 10],
    rampa: ['#0b1f4b', '#173f7a', '#1d6f8a', '#2a9d7c', '#6cc15a', '#c2dc4a', '#f0e442'],
    sensores: ['S2', 'Landsat', 'OLCI'],
  },
  ndci: {
    id: 'ndci',
    pregunta: { es: 'Índice de clorofila (NDCI)', en: 'Chlorophyll index (NDCI)' },
    nombre: { es: 'NDCI', en: 'NDCI' },
    unidad: '', escala: 'lineal', dominio: [-0.2, 0.4],
    rampa: ['#0b1f4b', '#173f7a', '#1d6f8a', '#2a9d7c', '#6cc15a', '#c2dc4a', '#f0e442'],
    sensores: ['S2', 'OLCI'],
    motivo: { es: 'Landsat no tiene la banda del borde rojo que usa el NDCI.', en: 'Landsat lacks the red-edge band NDCI needs.' },
  },
  luz: {
    id: 'luz',
    pregunta: { es: '¿Hasta dónde llega la luz?', en: 'How deep does light reach?' },
    nombre: { es: 'Atenuación de la luz (Kd490)', en: 'Light attenuation (Kd490)' },
    unidad: 'm⁻¹', escala: 'log', dominio: [0.03, 1.5],
    rampa: ['#bfefff', '#6cc9e8', '#2a92c2', '#1f6f9c', '#5c7f6a', '#a3874f', '#7a5230'],
    sensores: ['S2', 'Landsat'],
    motivo: { es: 'OCEANOS no calcula Kd490 para OLCI.', en: 'OCEANOS does not compute Kd490 for OLCI.' },
  },
  sargazo: {
    id: 'sargazo',
    pregunta: { es: '¿Hay sargazo flotando?', en: 'Is there floating sargassum?' },
    nombre: { es: 'Sargazo (FAI)', en: 'Sargassum (FAI)' },
    unidad: '', escala: 'lineal', dominio: [-0.01, 0.06],
    rampa: ['#0d2b30', '#1d4a4f', '#4f6f5a', '#b8862f', '#e3b65a', '#f3d58a', '#fff3cf'],
    sensores: ['S2', 'Landsat'],
    motivo: { es: 'OCEANOS no calcula el FAI para OLCI.', en: 'OCEANOS does not compute FAI for OLCI.' },
  },
};

export const ORDEN_PANEL: Familia[] = ['turbidez', 'clorofila', 'luz', 'sargazo'];

/** Algoritmos de clorofila disponibles por sensor; el primero es el preferido. */
export const ALGORITMOS_CLOROFILA: Record<Sensor, string[]> = {
  S2: ['chl_oc3', 'chl_re_gons', 'chl_oc2', 'chl_ci'],
  Landsat: ['chl_oc3', 'chl_oc2f', 'chl_ci'],
  OLCI: ['chl_oc4', 'chl_ci'],
};

export const NOMBRE_ALGORITMO: Record<string, string> = {
  chl_oc2: 'OC2', chl_oc2f: 'OC2', chl_oc3: 'OC3', chl_oc4: 'OC4', chl_ci: 'CI (Hu)', chl_re_gons: 'Gons',
  TUR_Nechad2009: 'Nechad 2009', SPM_Nechad2010: 'Nechad 2010', fai: 'FAI', ndci: 'NDCI', qaa_v6_Kd_490: 'QAA v6',
};

export function familiaDe(variable: string): Familia | null {
  if (variable.startsWith('TUR_')) return 'turbidez';
  if (variable.startsWith('SPM_')) return 'sedimentos';
  if (variable.startsWith('chl_')) return 'clorofila';
  if (variable === 'ndci') return 'ndci';
  if (variable.includes('Kd_490')) return 'luz';
  if (variable === 'fai') return 'sargazo';
  return null;
}

export function nombreAlgoritmo(variable: string): string {
  const base = variable.replace(/_\d{3}$/, '');
  return NOMBRE_ALGORITMO[base] ?? NOMBRE_ALGORITMO[variable] ?? variable;
}

/** Posición 0–1 de un valor en el dominio, con escala log o lineal; null si no es un número. */
export function posicion(v: number, dominio: [number, number], escala: 'log' | 'lineal'): number | null {
  if (!Number.isFinite(v)) return null;
  const [a, b] = dominio;
  let t: number;
  if (escala === 'log') {
    const lv = Math.log(Math.max(v, a * 1e-3));
    t = (lv - Math.log(a)) / (Math.log(b) - Math.log(a));
  } else {
    t = (v - a) / (b - a);
  }
  return Math.min(1, Math.max(0, t));
}

/** Inverso de `posicion`: el valor que corresponde a t ∈ [0, 1]. */
export function valorEn(t: number, dominio: [number, number], escala: 'log' | 'lineal'): number {
  const [a, b] = dominio;
  return escala === 'log' ? Math.exp(Math.log(a) + t * (Math.log(b) - Math.log(a))) : a + t * (b - a);
}

type Umbral = { cortes: number[]; es: string[]; en: string[] };
const U = umbrales as unknown as Record<string, Umbral>;

export function etiqueta(familia: Familia, v: number, lang: Idioma): string | null {
  const u = U[familia];
  if (!u || !Number.isFinite(v)) return null;
  let i = 0;
  while (i < u.cortes.length && v >= u.cortes[i]) i++;
  return u[lang][i];
}

export function umbralesDe(familia: Familia): Umbral | null {
  return U[familia] ?? null;
}

/** Formato de cifras con coma decimal en español, sin ceros de más. */
export function cifra(v: number, lang: Idioma, decimales?: number): string {
  if (!Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  const d = decimales ?? (abs >= 100 ? 0 : abs >= 10 ? 1 : abs >= 1 ? 2 : abs >= 0.1 ? 2 : 3);
  return v.toLocaleString(lang === 'es' ? 'es' : 'en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
}
