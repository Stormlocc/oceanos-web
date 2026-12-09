import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { hallazgos, imagenMes, enlaceVisor, COBERTURA_MINIMA } from '../../src/datos/hallazgos';
import { capaPara, medianaMes } from '../../src/datos/manifiesto';
import type { Manifiesto, Vista } from '../../src/datos/tipos';

const base: Manifiesto = JSON.parse(readFileSync(new URL('./fixtures/ultimo.json', import.meta.url), 'utf8'));

/** El fixture con una vista por capa de turbidez, FAI y clorofila; cobertura = n_validos relativo. */
function conVistas(cobertura: (ruta: string) => number = () => 0.4): Manifiesto {
  const vistas: Vista[] = base.capas
    .filter((c) => /^(TUR_|chl_|qaa_|fai$)/.test(c.variable))
    .map((c) => ({ capa: c.ruta, ruta: c.ruta.replace(/^(\d{4}-\d{2})\//, '$1/vistas/').replace(/\.tif$/, '.webp'), bytes: 1,
      cobertura: c.tipo === 'mensual' ? cobertura(c.ruta) : (c.resumen?.n_validos ?? 0) / 1e6, caja_wgs84: [0, 0, 1, 1] }));
  return { ...base, vistas };
}

describe('hallazgos', () => {
  it('la más clara es la de menor mediana de turbidez, y la más turbia la de mayor', () => {
    const m = conVistas();
    const hs = hallazgos(m);
    const clara = hs.find((h) => h.id === 'clara')!;
    const turbia = hs.find((h) => h.id === 'turbia')!;
    const p = medianaMes(m, 'la_parguera_guanica', 'turbidez')!.valor;
    const q = medianaMes(m, 'ponce_guayanilla', 'turbidez')!.valor;
    expect(clara.zona).toBe(p < q ? 'la_parguera_guanica' : 'ponce_guayanilla');
    expect(turbia.zona).not.toBe(clara.zona);
    expect(clara.valor).toBe(Math.min(p, q));
    expect(clara.otro!.valor).toBe(Math.max(p, q));
    expect(clara.imagen!.vista.ruta).toMatch(/vistas\/.*\/mensual\/TUR_/);
  });

  it('sin vistas (manifiesto viejo) los hallazgos salen igual, sin imagen', () => {
    const hs = hallazgos(base);
    expect(hs.map((h) => h.id)).toContain('clara');
    expect(hs.find((h) => h.id === 'clara')!.imagen).toBeNull();
    expect(hs.find((h) => h.id === 'olci')).toBeUndefined();   // OLCI solo aparece si hay imagen
  });

  it('un hallazgo sin datos se omite: una sola costa no tiene "más clara"', () => {
    const m = conVistas();
    const una = { ...m, capas: m.capas.filter((c) => c.zona === 'ponce_guayanilla') };
    const ids = hallazgos(una).map((h) => h.id);
    expect(ids).not.toContain('clara');
    expect(ids).not.toContain('clorofila');
    expect(ids).toContain('mejor_dia');
  });

  it('un compuesto con poca agua visible usa el mejor día y lo marca', () => {
    const m = conVistas(() => COBERTURA_MINIMA / 2);
    const capa = capaPara(m, { zona: 'ponce_guayanilla', sensor: 'S2', familia: 'turbidez' });
    const img = imagenMes(m, capa, 'turbidez')!;
    expect(img.porDia).toBe(true);
    expect(img.dia).toMatch(/^2026-09-\d\d$/);
    expect(img.capa.tipo).toBe('escena_diaria');
    const mejor = Math.max(...m.vistas!.filter((v) => v.capa.includes('/ponce_guayanilla/S2/escena_diaria/') && v.capa.includes('/TUR_')).map((v) => v.cobertura));
    expect(img.vista.cobertura).toBe(mejor);
  });

  it('el enlace abre el visor en la misma imagen', () => {
    const m = conVistas(() => COBERTURA_MINIMA / 2);
    const h = hallazgos(m).find((x) => x.id === 'clara')!;
    expect(enlaceVisor(h)).toMatch(new RegExp(`^#z=${h.zona}&s=S2&v=turbidez&d=2026-09-\\d\\d$`));
    const s = hallazgos(m).find((x) => x.id === 'sargazo');
    if (s) expect(enlaceVisor(s)).toMatch(/v=sargazo&d=/);
  });

  it('los días con imagen de "nubes" no cuentan OLCI', () => {
    const h = hallazgos(conVistas()).find((x) => x.id === 'nubes');
    if (h) expect(h.valor!).toBeLessThan(10);
  });
});
