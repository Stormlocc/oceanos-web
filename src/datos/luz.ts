// "La luz llega a N m": profundidad a la que queda el 10 % de la luz de 490 nm.
// I(z) = I0·e^(−Kd·z)  →  z(10 %) = ln(10) / Kd ≈ 2,3 / Kd.
export const LN10 = Math.log(10);
export const TOPE_M = 60;

export function profundidadLuz(kd: number): number | null {
  if (!Number.isFinite(kd) || kd <= 0) return null;
  return LN10 / kd;
}

/** Eje de la portada: de 0 a la costa más honda redondeada hacia arriba a 10 m (mín. 10, máx. el tope). */
export function ejeProfundidad(profundidades: Array<number | null>): number {
  const validas = profundidades.filter((p): p is number => p !== null && Number.isFinite(p));
  if (validas.length === 0) return 20;
  const max = Math.min(Math.max(...validas), TOPE_M);
  return Math.min(TOPE_M, Math.max(10, Math.ceil(max / 10) * 10));
}
