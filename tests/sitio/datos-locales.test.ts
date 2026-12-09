import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import { Writable } from 'node:stream';
// @ts-ignore módulo JS
import { manejador } from '../../integraciones/datos-locales.mjs';

function pedir(h: any, url: string, range?: string): Promise<{ status: number; headers: Record<string, any>; body: string }> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    const headers: Record<string, any> = {};
    const res: any = new Writable({ write(c, _e, cb) { chunks.push(Buffer.from(c)); cb(); } });
    res.statusCode = 200;
    res.setHeader = (k: string, v: any) => { headers[k.toLowerCase()] = v; };
    const fin = () => resolve({ status: res.statusCode, headers, body: Buffer.concat(chunks).toString() });
    res.on('finish', fin);
    const origEnd = res.end.bind(res);
    res.end = (...a: any[]) => { origEnd(...a); return res; };
    const req: any = Object.assign(new EventEmitter(), { url, method: 'GET', headers: range ? { range } : {} });
    h(req, res, () => resolve({ status: -1, headers, body: '' }));
  });
}

describe('middleware de datos locales', () => {
  const dir = mkdtempSync(join(tmpdir(), 'w2c-'));
  writeFileSync(join(dir, 'a.tif'), '0123456789');
  const h = manejador(dir, '/datos/');
  it('responde 206 con el rango pedido', async () => {
    const r = await pedir(h, '/datos/a.tif', 'bytes=2-5');
    expect(r.status).toBe(206);
    expect(r.body).toBe('2345');
    expect(r.headers['content-range']).toBe('bytes 2-5/10');
  });
  it('sufijo y archivo completo', async () => {
    expect((await pedir(h, '/datos/a.tif', 'bytes=-3')).body).toBe('789');
    expect((await pedir(h, '/datos/a.tif')).body).toBe('0123456789');
  });
  it('no sale de la carpeta y deja pasar otras rutas', async () => {
    expect((await pedir(h, '/datos/../../etc/passwd')).status).not.toBe(200);
    expect((await pedir(h, '/datos/%2e%2e/%2e%2e/etc/passwd')).status).not.toBe(200);
    expect((await pedir(h, '/datos/x/..%2f..%2f..%2fetc%2fpasswd')).status).toBe(403);
    expect((await pedir(h, '/otra')).status).toBe(-1);
  });
});
