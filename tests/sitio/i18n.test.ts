import { describe, expect, it } from 'vitest';
import es from '../../src/i18n/es.json';
import en from '../../src/i18n/en.json';
import { t, nombreMes, nombreDia, ruta } from '../../src/i18n';

describe('i18n', () => {
  it('ES y EN tienen las mismas claves', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
  });
  it('las variables de cada texto coinciden entre idiomas', () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const k of Object.keys(es)) expect(vars((en as any)[k]), k).toBe(vars((es as any)[k]));
  });
  it('reemplaza variables y nombra meses y días', () => {
    expect(t('es', 'arco.h1', { mes: 'septiembre de 2026' })).toBe('El agua de cuatro costas de Puerto Rico en septiembre de 2026');
    expect(nombreMes('es', '2026-09')).toBe('septiembre de 2026');
    expect(nombreMes('en', '2026-09')).toBe('September 2026');
    expect(nombreDia('es', '2026-09-03')).toBe('3 de septiembre');
    expect(ruta('en', 'mapa')).toBe('/en/mapa/');
    expect(ruta('es')).toBe('/es/');
  });
});
