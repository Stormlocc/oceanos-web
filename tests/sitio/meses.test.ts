import { describe, expect, it, vi } from 'vitest';
import { FuenteCOG, mesValido } from '../../src/visor/fuente-datos';
import type { IndiceMeses } from '../../src/datos/tipos';

const indice: IndiceMeses = { version: 1, meses: [{ mes: '2026-01', sensores: ['S2', 'Fusion'] }, { mes: '2025-12', sensores: ['S2'] }] };
const capa = (mes: string) => ({ ruta: `${mes}/z/S2/mensual/chl.tif` }) as never;

/** fetch simulado: responde según la ruta pedida; registra las URL. */
function simulado(respuestas: Record<string, number | object>) {
  const pedidas: string[] = [];
  const f = vi.fn(async (url: string) => {
    pedidas.push(url);
    const clave = Object.keys(respuestas).find((k) => url.endsWith(k));
    const r = clave === undefined ? 404 : respuestas[clave];
    return typeof r === 'number' ? new Response('', { status: r }) : new Response(JSON.stringify(r), { status: 200 });
  });
  return { f: f as unknown as typeof fetch, pedidas };
}

describe('mesValido', () => {
  it('acepta un mes del índice', () => expect(mesValido(indice, '2026-01', '2025-12')).toEqual({ mes: '2025-12', aviso: false }));
  it('un mes que no está vuelve al publicado con aviso', () => expect(mesValido(indice, '2026-01', '2024-01')).toEqual({ mes: '2026-01', aviso: true }));
  it('sin mes pedido, el publicado sin aviso', () => expect(mesValido(indice, '2026-01')).toEqual({ mes: '2026-01', aviso: false }));
  it('sin índice (público), cualquier otro mes vuelve al publicado con aviso', () =>
    expect(mesValido(null, '2026-01', '2025-12')).toEqual({ mes: '2026-01', aviso: true }));
  it('sin índice, pedir el publicado no avisa', () => expect(mesValido(null, '2026-01', '2026-01')).toEqual({ mes: '2026-01', aviso: false }));
});

describe('fuente de datos con dos árboles', () => {
  it('el mes publicado sale de publico/ultimo.json', async () => {
    const { f, pedidas } = simulado({ 'publico/ultimo.json': { mes: '2026-01', capas: [] } });
    const fuente = new FuenteCOG({ modo: 'publico', fetch: f });
    expect((await fuente.publicado()).mes).toBe('2026-01');
    expect(pedidas).toEqual(['/datos/publico/ultimo.json']);
  });

  it('en modo público no pide el índice y las capas salen de publico/', async () => {
    const { f, pedidas } = simulado({});
    const fuente = new FuenteCOG({ modo: 'publico', fetch: f });
    expect(await fuente.meses()).toBeNull();
    expect(pedidas).toEqual([]);
    expect(fuente.url(capa('2026-01'))).toBe('/datos/publico/2026-01/z/S2/mensual/chl.tif');
  });

  it('en modo expertos un 403 deja el sitio en público', async () => {
    const { f } = simulado({ 'historial/meses.json': 403 });
    const fuente = new FuenteCOG({ modo: 'expertos', fetch: f });
    expect(await fuente.meses()).toBeNull();
    expect(fuente.url(capa('2026-01'))).toBe('/datos/publico/2026-01/z/S2/mensual/chl.tif');
  });

  it('en modo expertos lee el índice, los manifiestos y las capas del historial', async () => {
    const { f, pedidas } = simulado({ 'historial/meses.json': indice, 'historial/2025-12/manifiesto.json': { mes: '2025-12', capas: [] } });
    const fuente = new FuenteCOG({ modo: 'expertos', fetch: f });
    expect(await fuente.meses()).toEqual(indice);
    expect((await fuente.manifiesto('2025-12')).mes).toBe('2025-12');
    await fuente.manifiesto('2025-12');                                   // una sola petición por mes
    expect(pedidas.filter((u) => u.endsWith('2025-12/manifiesto.json'))).toEqual(['/datos/historial/2025-12/manifiesto.json']);
    expect(fuente.url(capa('2025-12'))).toBe('/datos/historial/2025-12/z/S2/mensual/chl.tif');
  });

  it('sin mes, o con el publicado, el manifiesto es el publicado', async () => {
    const { f, pedidas } = simulado({ 'publico/ultimo.json': { mes: '2026-01', capas: [] }, 'historial/meses.json': indice });
    const fuente = new FuenteCOG({ modo: 'expertos', fetch: f });
    await fuente.meses();
    expect((await fuente.manifiesto()).mes).toBe('2026-01');
    expect((await fuente.manifiesto('2026-01')).mes).toBe('2026-01');
    expect(pedidas.filter((u) => u.includes('manifiesto.json'))).toEqual([]);
  });

  it('un manifiesto que falla se puede volver a pedir', async () => {
    let n = 0;
    const f = (async () => (++n === 1 ? new Response('', { status: 500 }) : new Response(JSON.stringify({ mes: '2026-01', capas: [] })))) as unknown as typeof fetch;
    const fuente = new FuenteCOG({ modo: 'publico', fetch: f });
    await expect(fuente.publicado()).rejects.toThrow();
    expect((await fuente.publicado()).mes).toBe('2026-01');
  });
});
