// Estadísticas de un área dibujada sobre los valores de una ventana del COG.
import { posicion, valorEn } from '../datos/variables';

export type Punto = [number, number]; // metros Web Mercator

/** Punto en polígono (regla par-impar). */
export function dentro(p: Punto, poli: Punto[]): boolean {
  let c = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const [xi, yi] = poli[i], [xj, yj] = poli[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Área de un polígono en Web Mercator, corregida a metros reales por la latitud media. */
export function areaKm2(poli: Punto[], latMedia: number): number {
  let a = 0;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) a += (poli[j][0] + poli[i][0]) * (poli[j][1] - poli[i][1]);
  const k = Math.cos((latMedia * Math.PI) / 180);
  return (Math.abs(a / 2) * k * k) / 1e6;
}

export interface Ventana { valores: ArrayLike<number>; ancho: number; alto: number; x0: number; y0: number; res: number; nodata: number | null }

/** Valores válidos cuyo centro de píxel cae dentro del polígono. */
export function valoresDentro(v: Ventana, poli: Punto[]): number[] {
  const out: number[] = [];
  for (let f = 0; f < v.alto; f++) {
    const y = v.y0 - (f + 0.5) * v.res;
    for (let c = 0; c < v.ancho; c++) {
      const val = v.valores[f * v.ancho + c];
      if (!Number.isFinite(val) || (v.nodata !== null && val === v.nodata)) continue;
      if (dentro([v.x0 + (c + 0.5) * v.res, y], poli)) out.push(val);
    }
  }
  return out;
}

export function percentil(ordenados: number[], q: number): number {
  if (ordenados.length === 0) return NaN;
  const p = (ordenados.length - 1) * q, a = Math.floor(p), b = Math.ceil(p);
  return ordenados[a] + (ordenados[b] - ordenados[a]) * (p - a);
}

export interface Estadisticas { n: number; media: number; mediana: number; p10: number; p90: number; sobre: number; histograma: { desde: number; hasta: number; n: number }[] }

/** Media, mediana, p10–p90, fracción sobre un umbral e histograma en el espacio de la escala. */
export function estadisticas(vals: number[], umbral: number, dominio: [number, number], escala: 'log' | 'lineal', cajas = 16): Estadisticas {
  const o = [...vals].sort((a, b) => a - b);
  const n = o.length;
  const media = n ? o.reduce((s, x) => s + x, 0) / n : NaN;
  const hist = Array.from({ length: cajas }, (_, i) => ({ desde: valorEn(i / cajas, dominio, escala), hasta: valorEn((i + 1) / cajas, dominio, escala), n: 0 }));
  for (const x of o) hist[Math.min(cajas - 1, Math.floor(posicion(x, dominio, escala)! * cajas))].n++;
  return { n, media, mediana: percentil(o, 0.5), p10: percentil(o, 0.1), p90: percentil(o, 0.9), sobre: n ? o.filter((x) => x > umbral).length / n : 0, histograma: hist };
}

export function csv(vals: number[], encabezado: string[]): string {
  return [...encabezado.map((l) => `# ${l}`), 'valor', ...vals.map((v) => String(v))].join('\n') + '\n';
}
