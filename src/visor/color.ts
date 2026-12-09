// Escalas de color: una tabla de 256 colores por rampa; el valor se ubica con la
// escala log o lineal de su familia. Los píxeles sin dato quedan transparentes.
import { posicion } from '../datos/variables';

export type RGB = [number, number, number];

export function hexARgb(h: string): RGB {
  const v = parseInt(h.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** 256 colores interpolados a lo largo de la rampa. */
export function tabla(rampa: string[]): Uint8ClampedArray {
  const cs = rampa.map(hexARgb);
  const t = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const p = (i / 255) * (cs.length - 1);
    const a = Math.floor(p), b = Math.min(cs.length - 1, a + 1), f = p - a;
    for (let k = 0; k < 3; k++) t[i * 3 + k] = Math.round(cs[a][k] + (cs[b][k] - cs[a][k]) * f);
  }
  return t;
}

export interface Estilo { dominio: [number, number]; escala: 'log' | 'lineal'; tabla: Uint8ClampedArray; nodata: number | null; discreto?: boolean }

/** Pinta valores en RGBA. NaN, ±Inf y el nodata quedan transparentes. */
export function pintar(valores: ArrayLike<number>, e: Estilo, salida: Uint8ClampedArray): void {
  for (let i = 0; i < valores.length; i++) {
    const v = valores[i];
    const o = i * 4;
    if (!Number.isFinite(v) || (e.nodata !== null && v === e.nodata)) { salida[o + 3] = 0; continue; }
    const t = posicion(v, e.dominio, e.escala)!;
    const j = Math.round(t * 255) * 3;
    salida[o] = e.tabla[j]; salida[o + 1] = e.tabla[j + 1]; salida[o + 2] = e.tabla[j + 2]; salida[o + 3] = 255;
  }
}

/** Gradiente CSS de la rampa, para la leyenda (de abajo hacia arriba). */
export const gradienteCss = (rampa: string[]) => `linear-gradient(0deg, ${rampa.join(', ')})`;
