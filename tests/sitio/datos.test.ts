import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { profundidadLuz, ejeProfundidad } from '../../src/datos/luz';
import { etiqueta, familiaDe, posicion, valorEn, cifra, nombreAlgoritmo } from '../../src/datos/variables';
import { capaPara, diasDe, luzPorZona, existeFamilia, variablesDe, capasDe, auxiliar } from '../../src/datos/manifiesto';
import type { Manifiesto } from '../../src/datos/tipos';

const m: Manifiesto = JSON.parse(readFileSync(new URL('./fixtures/ultimo.json', import.meta.url), 'utf8'));

describe('luz', () => {
  it('2,3/Kd', () => {
    expect(profundidadLuz(0.242)!).toBeCloseTo(9.51, 1);
    expect(profundidadLuz(0.514)!).toBeCloseTo(4.48, 1);
    expect(profundidadLuz(0)).toBeNull();
    expect(profundidadLuz(NaN)).toBeNull();
  });
  it('eje adaptativo redondeado a 10 m, con tope', () => {
    expect(ejeProfundidad([4.5, 9.5])).toBe(10);
    expect(ejeProfundidad([4.5, 12])).toBe(20);
    expect(ejeProfundidad([39])).toBe(40);
    expect(ejeProfundidad([200])).toBe(60);
    expect(ejeProfundidad([null])).toBe(20);
  });
});

describe('variables', () => {
  it('agrupa por prefijo', () => {
    expect(familiaDe('TUR_Nechad2009_654')).toBe('turbidez');
    expect(familiaDe('SPM_Nechad2010_667')).toBe('sedimentos');
    expect(familiaDe('chl_re_gons')).toBe('clorofila');
    expect(familiaDe('qaa_v6_Kd_490')).toBe('luz');
    expect(familiaDe('fai')).toBe('sargazo');
    expect(familiaDe('n_observaciones')).toBeNull();
    expect(nombreAlgoritmo('TUR_Nechad2009_665')).toBe('Nechad 2009');
  });
  it('etiquetas en palabras', () => {
    expect(etiqueta('turbidez', 0.5, 'es')).toBe('Muy clara');
    expect(etiqueta('turbidez', 2.4, 'es')).toBe('Algo turbia');
    expect(etiqueta('turbidez', 60, 'en')).toBe('Very turbid');
    expect(etiqueta('sargazo', 0.03, 'es')).toBe('Posible sargazo');
    expect(etiqueta('sargazo', 0.06, 'es')).toBe('Sargazo');
    expect(etiqueta('turbidez', NaN, 'es')).toBeNull();
  });
  it('escala log ida y vuelta', () => {
    const t = posicion(5, [0.3, 50], 'log')!;
    expect(valorEn(t, [0.3, 50], 'log')).toBeCloseTo(5, 6);
    expect(posicion(1000, [0.3, 50], 'log')).toBe(1);
    expect(posicion(-1, [0.3, 50], 'log')).toBe(0);
    expect(posicion(NaN, [0, 1], 'lineal')).toBeNull();
  });
  it('cifras con coma en español', () => {
    expect(cifra(2.4, 'es')).toBe('2,4');
    expect(cifra(2.4, 'en')).toBe('2.4');
  });
});

describe('manifiesto', () => {
  it('compuesto preferido por familia', () => {
    const c = capaPara(m, { zona: 'ponce_guayanilla', sensor: 'S2', familia: 'clorofila' })!;
    expect(c.variable).toBe('chl_oc3');
    expect(c.tipo).toBe('mensual');
    const t = capaPara(m, { zona: 'la_parguera_guanica', sensor: 'Landsat', familia: 'turbidez' })!;
    expect(t.variable.startsWith('TUR_')).toBe(true);
  });
  it('variable inexistente → null y familia no disponible', () => {
    expect(capaPara(m, { zona: 'ponce_guayanilla', sensor: 'OLCI', familia: 'luz' })).toBeNull();
    expect(existeFamilia(m, 'ponce_guayanilla', 'OLCI', 'luz')).toBe(false);
    expect(existeFamilia(m, 'ponce_guayanilla', 'OLCI', 'sargazo')).toBe(false);
    expect(existeFamilia(m, 'ponce_guayanilla', 'S2', 'sargazo')).toBe(true);
  });
  it('mismo algoritmo con otra banda en un día', () => {
    const dias = m.dias['ponce_guayanilla/S2'];
    for (const dia of dias) {
      const c = capaPara(m, { zona: 'ponce_guayanilla', sensor: 'S2', familia: 'turbidez', variable: 'TUR_Nechad2009_665', dia });
      if (c) expect(c.variable.startsWith('TUR_Nechad2009_')).toBe(true);
    }
  });
  it('días con cobertura relativa y días sin capa', () => {
    const d = diasDe(m, 'ponce_guayanilla', 'OLCI', 'turbidez');
    expect(d.length).toBe(m.dias['ponce_guayanilla/OLCI'].length);
    expect(Math.max(...d.map((x) => x.cobertura))).toBe(1);
    for (const x of d) if (!x.capa) expect(x.cobertura).toBe(0);
  });
  it('superimagen: solo los días con capa de la familia (no son pasadas del satélite)', () => {
    const capa = (tipo: 'escena_diaria' | 'sargazo_diario', periodo: string, variable: string) => ({
      ...m.capas[0], zona: 'fajardo_culebra', sensor: 'Fusion' as const, tipo, periodo, variable,
      resumen: { mediana: 1, p10: 1, p90: 1, p99: 1, maximo: 1, n_validos: 10 } });
    const f: Manifiesto = { ...m, mes: '2026-01',
      capas: [capa('escena_diaria', '2026-01-07', 'TUR_Nechad2009'), capa('sargazo_diario', '2026-01-03', 'fai')],
      dias: { 'fajardo_culebra/Fusion': ['2026-01-03', '2026-01-07'] } };
    expect(diasDe(f, 'fajardo_culebra', 'Fusion', 'turbidez').map((d) => d.fecha)).toEqual(['2026-01-07']);
    expect(diasDe(f, 'fajardo_culebra', 'Fusion', 'sargazo').map((d) => d.fecha)).toEqual(['2026-01-03']);
  });
  it('luz por zona: S2 primero, nunca OLCI', () => {
    const l = luzPorZona(m, 'ponce_guayanilla')!;
    expect(l.sensor).toBe('S2');
    expect(l.profundidad).toBeCloseTo(4.48, 1);
  });
  it('algoritmos de clorofila ordenados y capas auxiliares', () => {
    const capas = capasDe(m, 'ponce_guayanilla', 'S2', 'mensual');
    expect(variablesDe(capas, 'clorofila', 'S2')[0]).toBe('chl_oc3');
    expect(auxiliar(m, 'ponce_guayanilla', 'S2', 'n_observaciones')?.variable).toBe('n_observaciones');
  });
});
