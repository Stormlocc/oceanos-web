import { describe, expect, it } from 'vitest';
import { lecturaTesela, limitesTesela, elegirNivel, aMercator, pixelEn, EXT, type Geo } from '../../src/visor/teselas';
import { tabla, pintar, hexARgb } from '../../src/visor/color';
import { leerEstado, escribirEstado, POR_DEFECTO } from '../../src/visor/estado';
import { mesesLinea } from '../../src/visor/meses';
import { dentro, areaKm2, valoresDentro, estadisticas, percentil } from '../../src/visor/area';

// Un COG como los de Ponce S2: nivel completo de zoom 14 (9,5546 m) y 5 overviews.
const res14 = (2 * EXT) / 2 ** 14 / 256;
const geo: Geo = { origenX: -7452916.005917825, origenY: 2042397.3957799077, niveles: [0, 1, 2, 3, 4, 5].map((i) => ({ ancho: Math.ceil(7168 / 2 ** i), alto: Math.ceil(2560 / 2 ** i), res: res14 * 2 ** i })) };

describe('teselas', () => {
  it('la tesela que coincide con un bloque lee 256×256 a escala 1', () => {
    // tesela de zoom 14 cuya esquina es el origen del COG
    const x = Math.round((geo.origenX + EXT) / (2 * EXT / 2 ** 14));
    const y = Math.round((EXT - geo.origenY) / (2 * EXT / 2 ** 14));
    const l = lecturaTesela(geo, 14, x, y)!;
    expect(l.nivel).toBe(0);
    expect(l.ventana).toEqual([0, 0, 256, 256]);
    expect(l.destino.map((v) => Math.round(v))).toEqual([0, 0, 256, 256]);
  });
  it('a zoom 10 usa la overview 4', () => {
    const x = Math.floor((geo.origenX + EXT) / (2 * EXT / 2 ** 10));
    const y = Math.floor((EXT - geo.origenY) / (2 * EXT / 2 ** 10));
    expect(lecturaTesela(geo, 10, x, y)!.nivel).toBe(4);
  });
  it('borde parcial: solo dibuja donde hay datos', () => {
    const x = Math.round((geo.origenX + EXT) / (2 * EXT / 2 ** 14)) - 1; // a la izquierda del COG
    const y = Math.round((EXT - geo.origenY) / (2 * EXT / 2 ** 14));
    expect(lecturaTesela(geo, 14, x, y)).toBeNull();
    const ancho = geo.niveles[0].ancho; // última tesela a la derecha: 7168 = 28 × 256, exacta
    const xu = Math.round((geo.origenX + EXT) / (2 * EXT / 2 ** 14)) + ancho / 256 - 1;
    const l = lecturaTesela(geo, 14, xu, y)!;
    expect(l.ventana[2]).toBe(ancho);
  });
  it('sobre-zoom: ventana pequeña ampliada con vecino más cercano', () => {
    const x0 = Math.round((geo.origenX + EXT) / (2 * EXT / 2 ** 14));
    const y0 = Math.round((EXT - geo.origenY) / (2 * EXT / 2 ** 14));
    const l = lecturaTesela(geo, 16, x0 * 4, y0 * 4)!;
    expect(l.nivel).toBe(0);
    expect(l.ventana).toEqual([0, 0, 64, 64]);
    expect(Math.round(l.destino[2])).toBe(256);
  });
  it('elegirNivel nunca devuelve uno más grueso que la tesela', () => {
    expect(elegirNivel(geo, res14 * 3)).toBe(1);
    expect(elegirNivel(geo, res14 / 4)).toBe(0);
    expect(elegirNivel(geo, res14 * 1000)).toBe(5);
  });
  it('mercator y píxel', () => {
    const [mx, my] = aMercator(0, 0);
    expect(mx).toBeCloseTo(0); expect(my).toBeCloseTo(0);
    expect(limitesTesela(0, 0, 0)).toEqual([-EXT, -EXT, EXT, EXT]);
    expect(pixelEn(geo, -66.95, 17.9)).not.toBeNull();
    expect(pixelEn(geo, -60, 17.9)).toBeNull();
  });
});

describe('color', () => {
  it('tabla de 256 colores con los extremos de la rampa', () => {
    const t = tabla(['#000000', '#ffffff']);
    expect([...t.slice(0, 3)]).toEqual([0, 0, 0]);
    expect([...t.slice(765, 768)]).toEqual([255, 255, 255]);
    expect(hexARgb('#3CCFC4')).toEqual([60, 207, 196]);
  });
  it('NaN y nodata transparentes', () => {
    const s = new Uint8ClampedArray(12);
    pintar([NaN, 0, 5], { dominio: [1, 10], escala: 'log', tabla: tabla(['#000000', '#ffffff']), nodata: 0 }, s);
    expect(s[3]).toBe(0); expect(s[7]).toBe(0); expect(s[11]).toBe(255);
  });
});

describe('estado en la URL', () => {
  it('ida y vuelta', () => {
    const e = { ...POR_DEFECTO, zona: 'fajardo_culebra', sensor: 'OLCI' as const, familia: 'clorofila' as const, dia: '2026-09-03', vista: [-65.4, 18.3, 11] as [number, number, number], cortina: { sensor: 'S2' as const } };
    const r = leerEstado(escribirEstado(e), ['fajardo_culebra']);
    expect(r.zona).toBe('fajardo_culebra'); expect(r.sensor).toBe('OLCI'); expect(r.dia).toBe('2026-09-03');
    expect(r.vista).toEqual([-65.4, 18.3, 11]); expect(r.cortina?.sensor).toBe('S2');
  });
  it('ignora valores inválidos', () => {
    const r = leerEstado('#z=marte&s=MODIS&v=x&d=ayer&o=7&m=1,2', ['ponce_guayanilla']);
    expect(r.zona).toBe(POR_DEFECTO.zona); expect(r.sensor).toBe('S2'); expect(r.dia).toBeUndefined();
    expect(r.opacidad).toBe(1); expect(r.vista).toBeUndefined();
  });
});

describe('mes en la URL', () => {
  it('lee mes=AAAA-MM', () => expect(leerEstado('#z=fajardo_culebra&mes=2025-12', ['fajardo_culebra']).mes).toBe('2025-12'));
  it('ignora meses mal escritos', () => {
    expect(leerEstado('#mes=2025-3', []).mes).toBeUndefined();
    expect(leerEstado('#mes=x', []).mes).toBeUndefined();
  });
  it('escribe el mes solo si lo hay (el visor lo quita cuando es el publicado)', () => {
    expect(escribirEstado({ ...POR_DEFECTO, mes: '2025-12' })).toContain('mes=2025-12');
    expect(escribirEstado({ ...POR_DEFECTO })).not.toContain('mes=');
  });
});

describe('tira de meses', () => {
  const todos = Array.from({ length: 21 }, (_, i) => { const d = new Date(Date.UTC(2025, i, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; }).reverse();
  const indice = { version: 1 as const, meses: todos.map((mes) => ({ mes, sensores: ['S2' as const] })) };
  it('termina en el actual', () => expect(mesesLinea(indice, '2026-01')).toEqual(['2025-08', '2025-09', '2025-10', '2025-11', '2025-12', '2026-01']));
  it('al principio completa hacia adelante', () => expect(mesesLinea(indice, '2025-02')).toEqual(['2025-01', '2025-02', '2025-03', '2025-04', '2025-05', '2025-06']));
  it('con dos meses, los dos', () => expect(mesesLinea({ version: 1, meses: [{ mes: '2026-01', sensores: [] }, { mes: '2025-12', sensores: [] }] }, '2026-01')).toEqual(['2025-12', '2026-01']));
  it('con uno, solo ese', () => expect(mesesLinea({ version: 1, meses: [{ mes: '2026-01', sensores: [] }] }, '2026-01')).toEqual(['2026-01']));
});

describe('área', () => {
  const cuadrado: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];
  it('punto en polígono', () => {
    expect(dentro([5, 5], cuadrado)).toBe(true);
    expect(dentro([15, 5], cuadrado)).toBe(false);
  });
  it('área corregida por latitud', () => {
    expect(areaKm2([[0, 0], [1000, 0], [1000, 1000], [0, 1000]], 0)).toBeCloseTo(1, 6);
    expect(areaKm2([[0, 0], [1000, 0], [1000, 1000], [0, 1000]], 60)).toBeCloseTo(0.25, 6);
  });
  it('valores dentro, sin nodata', () => {
    // ventana 4×4 de 5 m desde (0, 20): el cuadrado cubre los 2×2 de abajo a la izquierda
    const v = { valores: [1, 1, 1, 1, 1, 1, 1, 1, 2, 3, 1, 1, NaN, 4, 1, 1], ancho: 4, alto: 4, x0: 0, y0: 20, res: 5, nodata: null };
    expect(valoresDentro(v, cuadrado).sort()).toEqual([2, 3, 4]);
  });
  it('estadísticas', () => {
    const e = estadisticas([1, 2, 3, 4, 10], 3.5, [1, 10], 'lineal', 9);
    expect(e.n).toBe(5); expect(e.media).toBe(4); expect(e.mediana).toBe(3);
    expect(e.sobre).toBeCloseTo(0.4); expect(e.histograma.reduce((s, h) => s + h.n, 0)).toBe(5);
    expect(percentil([], 0.5)).toBeNaN();
  });
});

import { buscar, LUGARES } from '../../src/visor/lugares';
import { ZONAS } from '../../src/datos/zonas';
describe('lugares', () => {
  it('busca sin tildes ni mayúsculas', () => {
    expect(buscar('guanica')[0].n).toBe('Guánica');
    expect(buscar('MAGUEY')[0].n).toBe('Isla Magueyes');
    expect(buscar('croabas')[0].n).toBe('Las Croabas');
    expect(buscar('zzz')).toEqual([]);
  });
  it('todo lugar pertenece a una zona y cae en Puerto Rico', () => {
    const ids = ZONAS.map((z) => z.id);
    for (const l of LUGARES) {
      expect(ids).toContain(l.z);
      expect(l.c[0]).toBeGreaterThan(-67.6); expect(l.c[0]).toBeLessThan(-65.1);
      expect(l.c[1]).toBeGreaterThan(17.8); expect(l.c[1]).toBeLessThan(18.6);
    }
  });
});
