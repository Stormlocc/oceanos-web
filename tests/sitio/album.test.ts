import { describe, expect, it } from 'vitest';
import { destacadas, filas } from '../../src/datos/album';
import type { Capa, Manifiesto, Vista } from '../../src/datos/tipos';

const capa = (zona: string, sensor: Capa['sensor'], variable: string, tipo: Capa['tipo'] = 'mensual'): Capa => ({
  zona, sensor, tipo, periodo: '2026-01', metodo: 'm', variable, unidades: '', ruta: `${zona}/${sensor}/${tipo}/${variable}.tif`,
  bytes: 1, limites_wgs84: [0, 0, 1, 1], n_escenas: 1, escenas: [], resumen: null });
const vista = (c: Capa, cobertura: number): Vista => ({ capa: c.ruta, ruta: c.ruta.replace('.tif', '.webp'), bytes: 1, cobertura, caja_wgs84: [0, 0, 1, 1] });

describe('álbum de la portada', () => {
  it('turbidez y clorofila del mes por costa, S2 primero y otro sensor si S2 casi no ve agua', () => {
    const cs = [
      capa('ponce_guayanilla', 'S2', 'TUR_Nechad2009_665'), capa('ponce_guayanilla', 'S2', 'chl_oc3'),
      capa('ponce_guayanilla', 'Fusion', 'TUR_Nechad2009'),
      capa('fajardo_culebra', 'S2', 'TUR_Nechad2009_665'), capa('fajardo_culebra', 'Landsat', 'TUR_Nechad2009_654'),
      capa('fajardo_culebra', 'S2', 'TUR_Nechad2009_665', 'escena_diaria'),
    ];
    const cob = [0.4, 0.4, 0.9, 0.01, 0.3, 0.8];
    const m = { mes: '2026-01', capas: cs, vistas: cs.map((c, i) => vista(c, cob[i])) } as unknown as Manifiesto;
    const r = destacadas(m).map((l) => `${l.capa.zona}/${l.capa.sensor}/${l.capa.variable}`);
    expect(r).toEqual(['ponce_guayanilla/S2/TUR_Nechad2009_665', 'ponce_guayanilla/S2/chl_oc3', 'fajardo_culebra/Landsat/TUR_Nechad2009_654']);
  });
  it('sin vistas, nada', () => {
    expect(destacadas({ mes: '2026-01', capas: [] } as unknown as Manifiesto)).toEqual([]);
  });
});

describe('filas justificadas', () => {
  it('cada fila llena el ancho y comparte la altura', () => {
    const r = filas([1, 1, 2, 1, 1, 2], 1000, 250, 20);
    for (const fila of [r.slice(0, 3), r.slice(3)]) {
      expect(fila.reduce((a, b) => a + b.w, 0) + 40).toBeCloseTo(1000, 6);
      expect(new Set(fila.map((x) => x.h.toFixed(6))).size).toBe(1);
    }
  });
  it('respeta el orden y equilibra las filas: ancha+angosta, ancha+angosta', () => {
    const r = filas([3, 0.5, 3, 0.5], 1000, 250, 20);
    expect(r[0].h).toBeCloseTo(980 / 3.5, 6);
    expect(r[1].h).toBeCloseTo(r[0].h, 6);
    expect(r[3].h).toBeCloseTo(r[2].h, 6);
  });
  it('una lámina sola no pasa del alto buscado', () => {
    expect(filas([0.5], 600, 250, 20)[0].h).toBe(250);
  });
});
