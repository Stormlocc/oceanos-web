// Geometría pura: qué ventana de un COG (GoogleMapsCompatible, EPSG:3857)
// corresponde a una tesela z/x/y del mapa, y dónde se dibuja dentro de ella.
export const EXT = 20037508.342789244; // media circunferencia de Web Mercator
export const TAM = 256;

export interface Nivel { ancho: number; alto: number; res: number } // res en m/píxel
export interface Geo { origenX: number; origenY: number; niveles: Nivel[] } // niveles: [0] = resolución completa

export function limitesTesela(z: number, x: number, y: number): [number, number, number, number] {
  const lado = (2 * EXT) / 2 ** z;
  return [-EXT + x * lado, EXT - (y + 1) * lado, -EXT + (x + 1) * lado, EXT - y * lado];
}

/** El nivel más grueso que sigue siendo tan fino como la tesela; si se acerca más, el completo. */
export function elegirNivel(geo: Geo, resTesela: number): number {
  let mejor = 0;
  geo.niveles.forEach((n, i) => { if (n.res <= resTesela * 1.001 && n.res >= geo.niveles[mejor].res) mejor = i; });
  return mejor;
}

export interface Lectura {
  nivel: number;
  ventana: [number, number, number, number]; // píxeles enteros [x0, y0, x1, y1) del nivel
  destino: [number, number, number, number]; // dx, dy, dw, dh en la tesela de 256
}

/** Ventana a leer para la tesela, o null si la tesela no toca el COG. */
export function lecturaTesela(geo: Geo, z: number, x: number, y: number): Lectura | null {
  const [minx, miny, maxx, maxy] = limitesTesela(z, x, y);
  const resT = (maxx - minx) / TAM;
  const nivel = elegirNivel(geo, resT);
  const n = geo.niveles[nivel];
  const px0 = (minx - geo.origenX) / n.res, px1 = (maxx - geo.origenX) / n.res;
  const py0 = (geo.origenY - maxy) / n.res, py1 = (geo.origenY - miny) / n.res;
  const x0 = Math.max(0, Math.floor(px0 + 1e-6)), x1 = Math.min(n.ancho, Math.ceil(px1 - 1e-6));
  const y0 = Math.max(0, Math.floor(py0 + 1e-6)), y1 = Math.min(n.alto, Math.ceil(py1 - 1e-6));
  if (x1 <= x0 || y1 <= y0) return null;
  const escala = TAM / (px1 - px0);
  return {
    nivel,
    ventana: [x0, y0, x1, y1],
    destino: [(x0 - px0) * escala, (y0 - py0) * escala, (x1 - x0) * escala, (y1 - y0) * escala],
  };
}

/** lon/lat → metros Web Mercator. */
export function aMercator(lon: number, lat: number): [number, number] {
  const x = (lon * EXT) / 180;
  const l = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const y = (Math.log(Math.tan(((90 + l) * Math.PI) / 360)) * EXT) / Math.PI;
  return [x, y];
}

/** Píxel (columna, fila) del nivel completo que contiene un punto, o null si cae fuera. */
export function pixelEn(geo: Geo, lon: number, lat: number): [number, number] | null {
  const [mx, my] = aMercator(lon, lat);
  const n = geo.niveles[0];
  const c = Math.floor((mx - geo.origenX) / n.res), f = Math.floor((geo.origenY - my) / n.res);
  if (c < 0 || f < 0 || c >= n.ancho || f >= n.alto) return null;
  return [c, f];
}
