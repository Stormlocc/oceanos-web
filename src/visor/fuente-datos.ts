// Interfaz de lectura de datos del visor. Hoy (arquitectura A) lee los COG con
// geotiff.js por rangos HTTP; mañana (B) puede llamar a TiTiler sin tocar los
// componentes, que solo conocen esta interfaz.
import { fromUrl, Pool, type GeoTIFF, type GeoTIFFImage } from 'geotiff';
import type { Capa, Manifiesto } from '../datos/tipos';
import { urlDatos } from '../config';
import { lecturaTesela, pixelEn, TAM, type Geo } from './teselas';
import { pintar, type Estilo } from './color';
import type { Ventana } from './area';

export interface FuenteDatos {
  manifiesto(): Promise<Manifiesto>;
  url(capa: Capa): string;
  /** PNG de la tesela pintada con el estilo, o null si la tesela no toca la capa. */
  tesela(capa: Capa, z: number, x: number, y: number, estilo: Estilo, signal?: AbortSignal): Promise<ArrayBuffer | null>;
  /** Valor exacto del nivel completo en un punto (null: fuera, tierra, nube o reflejo). */
  valorEn(capa: Capa, lon: number, lat: number): Promise<number | null>;
  /** Valores de una ventana en metros Web Mercator, con el nivel más fino que no pase de maxPixeles. */
  ventana(capa: Capa, bbox: [number, number, number, number], maxPixeles: number): Promise<Ventana | null>;
}

interface Abierto { tiff: GeoTIFF; imagenes: GeoTIFFImage[]; geo: Geo; nodata: number | null }

function crearPool(): Pool | undefined {
  try {
    if (typeof Worker === 'undefined') return undefined;
    const n = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1));
    return new Pool(n, () => new Worker(new URL('./decodificador.worker.ts', import.meta.url), { type: 'module' }));
  } catch { return undefined; }
}

export class FuenteCOG implements FuenteDatos {
  private abiertos = new Map<string, Promise<Abierto>>();
  private man?: Promise<Manifiesto>;
  private pool = crearPool();

  manifiesto(): Promise<Manifiesto> {
    this.man ??= fetch(urlDatos('ultimo.json')).then((r) => {
      if (!r.ok) throw new Error(`ultimo.json: ${r.status}`);
      return r.json();
    });
    this.man.catch(() => { this.man = undefined; });
    return this.man;
  }

  url(capa: Capa): string { return urlDatos(capa.ruta); }

  private abrir(capa: Capa): Promise<Abierto> {
    const u = this.url(capa);
    let p = this.abiertos.get(u);
    if (!p) {
      p = (async () => {
        const tiff = await fromUrl(u, { allowFullFile: false, blockSize: 65536, cacheSize: 200 });
        const n = await tiff.getImageCount();
        const imagenes: GeoTIFFImage[] = [];
        for (let i = 0; i < n; i++) imagenes.push(await tiff.getImage(i));
        const base = imagenes[0];
        const [ox, oy] = base.getOrigin();
        const [rx] = base.getResolution();
        const geo: Geo = {
          origenX: ox, origenY: oy,
          niveles: imagenes.map((im) => ({ ancho: im.getWidth(), alto: im.getHeight(), res: rx * (base.getWidth() / im.getWidth()) })),
        };
        const nd = base.getGDALNoData();
        return { tiff, imagenes, geo, nodata: nd === null || Number.isNaN(nd) ? null : nd };
      })();
      p.catch(() => this.abiertos.delete(u));
      this.abiertos.set(u, p);
      if (this.abiertos.size > 60) this.abiertos.delete(this.abiertos.keys().next().value!);
    }
    return p;
  }

  async tesela(capa: Capa, z: number, x: number, y: number, estilo: Estilo, signal?: AbortSignal): Promise<ArrayBuffer | null> {
    const a = await this.abrir(capa);
    const l = lecturaTesela(a.geo, z, x, y);
    if (!l) return null;
    const [x0, y0, x1, y1] = l.ventana;
    const datos = (await a.imagenes[l.nivel].readRasters({ window: [x0, y0, x1, y1], samples: [0], interleave: true, pool: this.pool, signal })) as unknown as ArrayLike<number>;
    const w = x1 - x0, h = y1 - y0;
    const rgba = new Uint8ClampedArray(w * h * 4);
    pintar(datos, { ...estilo, nodata: a.nodata ?? estilo.nodata }, rgba);
    const fuente = new OffscreenCanvas(w, h);
    fuente.getContext('2d')!.putImageData(new ImageData(rgba, w, h), 0, 0);
    const lienzo = new OffscreenCanvas(TAM, TAM);
    const ctx = lienzo.getContext('2d')!;
    ctx.imageSmoothingEnabled = false; // vecino más cercano al acercarse
    const [dx, dy, dw, dh] = l.destino;
    ctx.drawImage(fuente, dx, dy, dw, dh);
    return (await lienzo.convertToBlob({ type: 'image/png' })).arrayBuffer();
  }

  async valorEn(capa: Capa, lon: number, lat: number): Promise<number | null> {
    const a = await this.abrir(capa);
    const p = pixelEn(a.geo, lon, lat);
    if (!p) return null;
    const v = (await a.imagenes[0].readRasters({ window: [p[0], p[1], p[0] + 1, p[1] + 1], samples: [0], interleave: true, pool: this.pool })) as unknown as ArrayLike<number>;
    const x = Number(v[0]);
    if (!Number.isFinite(x) || (a.nodata !== null && x === a.nodata)) return null;
    return x;
  }

  async ventana(capa: Capa, bbox: [number, number, number, number], maxPixeles: number): Promise<Ventana | null> {
    const a = await this.abrir(capa);
    for (let i = 0; i < a.geo.niveles.length; i++) {
      const n = a.geo.niveles[i];
      const x0 = Math.max(0, Math.floor((bbox[0] - a.geo.origenX) / n.res)), x1 = Math.min(n.ancho, Math.ceil((bbox[2] - a.geo.origenX) / n.res));
      const y0 = Math.max(0, Math.floor((a.geo.origenY - bbox[3]) / n.res)), y1 = Math.min(n.alto, Math.ceil((a.geo.origenY - bbox[1]) / n.res));
      if (x1 <= x0 || y1 <= y0) return null;
      if ((x1 - x0) * (y1 - y0) > maxPixeles && i < a.geo.niveles.length - 1) continue;
      const valores = (await a.imagenes[i].readRasters({ window: [x0, y0, x1, y1], samples: [0], interleave: true, pool: this.pool })) as unknown as ArrayLike<number>;
      return { valores, ancho: x1 - x0, alto: y1 - y0, x0: a.geo.origenX + x0 * n.res, y0: a.geo.origenY - y0 * n.res, res: n.res, nodata: a.nodata };
    }
    return null;
  }
}
