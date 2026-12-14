// Las cuatro zonas del proyecto, en el orden en que se recorre la costa.
export interface Zona {
  id: string;
  nombre: string;           // igual en ES y EN
  corto: string;            // para el botón "Bajar a ..."
  centro: [number, number]; // lon, lat
  zoom: number;
}

export const ZONAS: Zona[] = [
  { id: 'mayaguez_cabo_rojo', nombre: 'Mayagüez–Cabo Rojo', corto: 'Mayagüez', centro: [-67.235, 18.12], zoom: 10.4 },
  { id: 'la_parguera_guanica', nombre: 'La Parguera–Guánica', corto: 'La Parguera', centro: [-67.02, 17.93], zoom: 11.2 },
  { id: 'ponce_guayanilla', nombre: 'Ponce–Guayanilla', corto: 'Ponce', centro: [-66.64, 17.95], zoom: 10.6 },
  { id: 'fajardo_culebra', nombre: 'Fajardo–Culebra', corto: 'Fajardo', centro: [-65.42, 18.3], zoom: 10.2 },
];

export const zonaPorId = (id: string) => ZONAS.find((z) => z.id === id);

export const SENSORES = [
  { id: 'S2', nombre: 'Sentinel-2', detalle: '10 m' },
  { id: 'Landsat', nombre: 'Landsat 8/9', detalle: '30 m' },
  { id: 'OLCI', nombre: 'Sentinel-3 OLCI', detalle: '300 m' },
  // Superimagen (fase 2): el nombre visible sale de i18n (mapa.fase2); detalle = la grilla base.
  { id: 'Fusion', nombre: 'Superimagen', detalle: '10 m' },
] as const;
