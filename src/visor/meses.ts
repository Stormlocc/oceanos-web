// Tira de meses del visor en modo expertos.
import type { IndiceMeses } from '../datos/tipos';

/** Hasta `n` meses del índice que terminan en `actual`, del más antiguo al más reciente; si no
 *  alcanzan hacia atrás, completa hacia adelante. */
export function mesesLinea(indice: IndiceMeses, actual: string, n = 6): string[] {
  const asc = indice.meses.map((m) => m.mes).sort();
  const i = Math.max(0, asc.indexOf(actual));
  const ini = Math.max(0, Math.min(i - n + 1, asc.length - n));
  return asc.slice(ini, ini + n);
}

/** Mes vecino en el índice: +1 más reciente, -1 más antiguo; null en los extremos. */
export function mesVecino(indice: IndiceMeses, actual: string, paso: 1 | -1): string | null {
  const asc = indice.meses.map((m) => m.mes).sort();
  const i = asc.indexOf(actual);
  return i < 0 ? null : asc[i + paso] ?? null;
}
