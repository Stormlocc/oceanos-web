// Qué láminas muestra el álbum de la portada. Función pura: se prueba sin navegador.
import type { Capa, Manifiesto, Sensor, Vista } from './tipos';
import { familiaDe, type Familia } from './variables';
import { ZONAS } from './zonas';
import { COBERTURA_MINIMA } from './hallazgos';

export interface Lamina { vista: Vista; capa: Capa }

/** Familias de la portada, en orden: lo primero que se pregunta del agua. */
export const FAMILIAS_PORTADA: Familia[] = ['turbidez', 'clorofila'];

/**
 * Láminas de la portada: por costa, la turbidez y la clorofila del compuesto del mes.
 * Sentinel-2 (10 m) si tiene agua visible; si casi no tiene, la del sensor con más agua.
 */
export function destacadas(m: Manifiesto): Lamina[] {
  const capas = new Map(m.capas.map((c) => [c.ruta, c]));
  const mensuales = (m.vistas ?? []).flatMap((vista) => {
    const capa = capas.get(vista.capa);
    return capa && capa.tipo === 'mensual' ? [{ vista, capa }] : [];
  });
  const out: Lamina[] = [];
  for (const z of ZONAS) {
    for (const familia of FAMILIAS_PORTADA) {
      const opciones = mensuales.filter((l) => l.capa.zona === z.id && familiaDe(l.capa.variable) === familia);
      const s2 = opciones.find((l) => l.capa.sensor === ('S2' as Sensor));
      const mejor = s2 && s2.vista.cobertura >= COBERTURA_MINIMA ? s2
        : opciones.reduce<Lamina | undefined>((a, b) => (!a || b.vista.cobertura > a.vista.cobertura ? b : a), undefined);
      if (mejor) out.push(mejor);
    }
  }
  return out;
}

/**
 * Filas justificadas: reparte láminas de proporciones `r` (ancho/alto) en filas de `ancho` px con `hueco`
 * entre ellas. Elige los cortes que dejan todas las filas lo más cerca posible de `alto` (programación dinámica,
 * como un párrafo bien justificado), para que no quede una fila con una sola lámina enorme ni una última fila vacía.
 * Cada fila se escala para llenar el ancho, sin pasar de `alto` × `crecer`; la última, sin pasar de `alto`
 * salvo con `ultimaLlena` (un conjunto fijo, como la portada, donde se ve mejor una caja completa).
 * Devuelve el ancho y el alto de cada lámina, en el mismo orden.
 */
export function filas(r: number[], ancho: number, alto: number, hueco: number, crecer = 1.3, ultimaLlena = false, maxFila = 8): { w: number; h: number }[] {
  const n = r.length;
  const hDe = (i: number, j: number) => {   // alto que llena el ancho con las láminas i..j-1
    let suma = 0; for (let k = i; k < j; k++) suma += r[k];
    return (ancho - hueco * (j - i - 1)) / suma;
  };
  const costo = new Array<number>(n + 1).fill(Infinity), corte = new Array<number>(n + 1).fill(0);
  costo[0] = 0;
  for (let j = 1; j <= n; j++) {
    for (let i = Math.max(0, j - maxFila); i < j; i++) {
      const h = hDe(i, j);
      const c = costo[i] + ((h - alto) / alto) ** 2;
      if (c < costo[j]) { costo[j] = c; corte[j] = i; }
    }
  }
  const tramos: [number, number][] = [];
  for (let j = n; j > 0; j = corte[j]) tramos.unshift([corte[j], j]);
  const out: { w: number; h: number }[] = [];
  tramos.forEach(([i, j], t) => {
    const h = Math.min(hDe(i, j), t === tramos.length - 1 && !ultimaLlena ? alto : alto * crecer);
    for (let k = i; k < j; k++) out.push({ w: r[k] * h, h });
  });
  return out;
}
