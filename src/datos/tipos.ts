// Tipos del manifiesto ultimo.json (versión 2) que produce `python -m exportador`.
// Fusion: superimagen de la fase 2 (S2 → Landsat → OLCI en la grilla de 10 m, lo más reciente primero).
export type Sensor = 'S2' | 'Landsat' | 'OLCI' | 'Fusion';
export type TipoCapa = 'mensual' | 'escena_diaria' | 'sargazo_diario';

/** historial/meses.json: los meses del historial, el más reciente primero, con los sensores que tienen datos. */
export interface IndiceMeses {
  version: 1;
  meses: { mes: string; sensores: Sensor[] }[];
}

export interface Resumen {
  mediana: number; p10: number; p90: number; p99: number; maximo: number; n_validos: number;
}

export interface Capa {
  zona: string;
  sensor: Sensor;
  tipo: TipoCapa;
  periodo: string;          // AAAA-MM (mensual) o AAAA-MM-DD (diaria)
  metodo: string;
  variable: string;
  unidades: string;
  ruta: string;             // relativa al árbol (publico/ o historial/): AAAA-MM/…
  bytes: number;
  limites_wgs84: [number, number, number, number];
  n_escenas: number;
  escenas: string[];
  resumen: Resumen | null;
}

/** Imagen ya pintada de una capa (WebP cuadrado, misma rampa que el visor). */
export interface Vista {
  capa: string;             // ruta de la capa que pinta
  ruta: string;             // ruta del WebP, relativa al árbol, como la de la capa
  bytes: number;
  cobertura: number;        // fracción 0–1 de píxeles con valor en toda la capa
  caja_wgs84: [number, number, number, number];
  ancho?: number;           // píxeles del WebP; ausentes en las vistas cuadradas anteriores al recorte al agua
  alto?: number;
}

export interface Manifiesto {
  version: number;
  mes: string;
  aoi: string;
  metodo: string;
  generado_utc: string;
  crs: string;
  bytes: number;
  zonas_sensores: string[];
  dias: Record<string, string[]>;
  capas: Capa[];
  vistas?: Vista[];         // ausente en manifiestos anteriores a las vistas
}
