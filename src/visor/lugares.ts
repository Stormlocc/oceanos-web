// Buscador de lugares con índice propio, sin servicios externos.
import datos from './lugares.json';

export interface Lugar { n: string; t: string; z: string; c: [number, number] }
export const LUGARES = datos.lugares as Lugar[];

/** Quita tildes y mayúsculas para comparar. */
export const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function buscar(q: string, max = 8): Lugar[] {
  const nq = normal(q);
  if (!nq) return [];
  const puntaje = (l: Lugar) => {
    const n = normal(l.n);
    if (n === nq) return 0;
    if (n.startsWith(nq)) return 1;
    if (n.split(/[\s(]+/).some((p) => p.startsWith(nq))) return 2;
    if (n.includes(nq)) return 3;
    return 9;
  };
  return LUGARES.map((l) => [puntaje(l), l] as const).filter(([p]) => p < 9).sort((a, b) => a[0] - b[0] || a[1].n.localeCompare(b[1].n)).slice(0, max).map(([, l]) => l);
}
