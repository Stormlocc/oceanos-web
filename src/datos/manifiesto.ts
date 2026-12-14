// Consultas sobre el manifiesto. Funciones puras: sirven igual en el navegador y en las pruebas.
import type { Capa, Manifiesto, Sensor, TipoCapa } from './tipos';
import { ALGORITMOS_CLOROFILA, familiaDe, FAMILIAS, type Familia } from './variables';
import { profundidadLuz } from './luz';

export const ORDEN_SENSORES: Sensor[] = ['S2', 'Landsat', 'OLCI'];
/** Sensores del visor: los tres satélites y la superimagen fusionada (fase 2). */
export const SENSORES_VISOR: Sensor[] = [...ORDEN_SENSORES, 'Fusion'];

export function capasDe(m: Manifiesto, zona: string, sensor: Sensor, tipo: TipoCapa, periodo?: string): Capa[] {
  return m.capas.filter((c) => c.zona === zona && c.sensor === sensor && c.tipo === tipo && (periodo === undefined || c.periodo === periodo));
}

/** Variables de una familia disponibles, con el algoritmo preferido primero. */
export function variablesDe(capas: Capa[], familia: Familia, sensor: Sensor): string[] {
  const vs = [...new Set(capas.filter((c) => familiaDe(c.variable) === familia).map((c) => c.variable))];
  if (familia === 'clorofila') {
    const orden = ALGORITMOS_CLOROFILA[sensor];
    vs.sort((a, b) => (orden.indexOf(a) + 99 * +(orden.indexOf(a) < 0)) - (orden.indexOf(b) + 99 * +(orden.indexOf(b) < 0)));
  } else {
    vs.sort();
  }
  return vs;
}

export interface Seleccion {
  zona: string;
  sensor: Sensor;
  familia: Familia;
  variable?: string;      // algoritmo concreto; si falta, el preferido
  dia?: string;           // AAAA-MM-DD; si falta, el compuesto del mes
}

/** La capa que corresponde a una selección, o null si no existe. */
export function capaPara(m: Manifiesto, s: Seleccion): Capa | null {
  const tipo: TipoCapa = s.dia ? (s.familia === 'sargazo' ? 'sargazo_diario' : 'escena_diaria') : 'mensual';
  const capas = capasDe(m, s.zona, s.sensor, tipo, s.dia ?? m.mes);
  const disponibles = variablesDe(capas, s.familia, s.sensor);
  if (disponibles.length === 0) return null;
  let variable = s.variable && disponibles.includes(s.variable) ? s.variable : undefined;
  if (!variable && s.variable) {
    // mismo algoritmo con otra banda (p. ej. _665 en un día y _667 en otro)
    const base = s.variable.replace(/_\d{3}$/, '');
    variable = disponibles.find((v) => v.replace(/_\d{3}$/, '') === base);
  }
  variable ??= disponibles[0];
  return capas.find((c) => c.variable === variable) ?? null;
}

/** Capa auxiliar del compuesto (n_observaciones, fecha_origen; sensor_origen en la superimagen). */
export function auxiliar(m: Manifiesto, zona: string, sensor: Sensor, variable: 'n_observaciones' | 'fecha_origen' | 'sensor_origen'): Capa | null {
  return capasDe(m, zona, sensor, 'mensual', m.mes).find((c) => c.variable === variable) ?? null;
}

/** Capa de origen de la superimagen (sensor_origen, fecha_origen) del mes o de un día. */
export function origen(m: Manifiesto, zona: string, variable: 'sensor_origen' | 'fecha_origen', dia?: string, sargazo = false): Capa | null {
  const tipo: TipoCapa = dia ? (sargazo ? 'sargazo_diario' : 'escena_diaria') : 'mensual';
  return capasDe(m, zona, 'Fusion', tipo, dia ?? m.mes).find((c) => c.variable === variable) ?? null;
}

export function existeFamilia(m: Manifiesto, zona: string, sensor: Sensor, familia: Familia): boolean {
  if (!FAMILIAS[familia].sensores.includes(sensor)) return false;
  return m.capas.some((c) => c.zona === zona && c.sensor === sensor && familiaDe(c.variable) === familia);
}

export interface Dia {
  fecha: string;
  capa: Capa | null;       // null: hubo escena pero ningún píxel de agua válido
  cobertura: number;       // 0–1, relativa al mejor día del mes para esa zona y sensor
}

/**
 * Días del mes con escena, para la línea de tiempo.
 * En la superimagen las fechas son productos (fusión a la fecha o sargazo del día), no pasadas:
 * un día sin capa de esa familia no es "pasada sin agua", así que no se muestra.
 */
export function diasDe(m: Manifiesto, zona: string, sensor: Sensor, familia: Familia, variable?: string): Dia[] {
  const fechas = m.dias[`${zona}/${sensor}`] ?? [];
  const dias = fechas.map((fecha) => {
    const capa = capaPara(m, { zona, sensor, familia, variable, dia: fecha });
    const n = capa?.resumen?.n_validos ?? 0;
    return { fecha, capa, n };
  }).filter((d) => sensor !== 'Fusion' || d.capa);
  const max = Math.max(1, ...dias.map((d) => d.n));
  return dias.map(({ n, ...d }) => ({ ...d, cobertura: n / max }));
}

export interface LuzZona { zona: string; sensor: Sensor; kd: number; profundidad: number; capa: Capa }

/** Mediana de Kd490 del compuesto del mes por zona: S2, si no hay, Landsat; nunca OLCI. */
export function luzPorZona(m: Manifiesto, zona: string): LuzZona | null {
  for (const sensor of ['S2', 'Landsat'] as Sensor[]) {
    const capa = capaPara(m, { zona, sensor, familia: 'luz' });
    const kd = capa?.resumen?.mediana;
    if (capa && kd !== undefined) {
      const p = profundidadLuz(kd);
      if (p !== null) return { zona, sensor, kd, profundidad: p, capa };
    }
  }
  return null;
}

/** Mediana del compuesto del mes de una familia: el sensor de más detalle que la tenga. */
export function medianaMes(m: Manifiesto, zona: string, familia: Familia): { valor: number; sensor: Sensor; capa: Capa } | null {
  for (const sensor of ORDEN_SENSORES) {
    const capa = capaPara(m, { zona, sensor, familia });
    if (capa?.resumen) return { valor: capa.resumen.mediana, sensor, capa };
  }
  return null;
}

/**
 * Días del mes con mapa de sargazo (FAI) en una zona, de cualquier sensor.
 * No se marca "día con sargazo": el FAI de fondo cambia de un día a otro
 * (p90 de hasta 0,018 en días sin balsas visibles) y un umbral sobre los
 * resúmenes de toda la zona daría falsos positivos. Ver docs/decisiones-sitio.md.
 */
export function diasConMapaSargazo(m: Manifiesto, zona: string): string[] {
  const s = new Set<string>();
  for (const sensor of ['S2', 'Landsat'] as Sensor[]) {
    for (const d of diasDe(m, zona, sensor, 'sargazo')) if (d.capa) s.add(d.fecha);
  }
  return [...s].sort();
}

/** Días con imagen en la zona (de los sensores dados; por defecto, cualquiera). */
export function diasConImagen(m: Manifiesto, zona: string, sensores: Sensor[] = ORDEN_SENSORES): number {
  const s = new Set<string>();
  for (const sensor of sensores) for (const f of m.dias[`${zona}/${sensor}`] ?? []) s.add(f);
  return s.size;
}
