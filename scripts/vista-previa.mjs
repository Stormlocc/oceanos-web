// Sirve dist/ como lo haría CloudFront, más los datos locales en /datos/.
// Uso: node scripts/vista-previa.mjs [puerto]
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { manejador } from '../integraciones/datos-locales.mjs';

const DIST = join(process.cwd(), 'dist');
const datos = manejador(join(process.cwd(), 'datos-locales/web'), '/datos/');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain' };
const puerto = Number(process.argv[2] ?? 4401);

createServer((req, res) => {
  datos(req, res, () => {
    let ruta;
    try { ruta = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { res.statusCode = 400; return res.end(); }
    if (ruta.includes('..')) { res.statusCode = 403; return res.end(); }
    let f = join(DIST, ruta);
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    else if (!extname(f) && existsSync(f + '/index.html')) { res.writeHead(301, { Location: ruta + '/' }); return res.end(); }
    if (!existsSync(f)) { res.statusCode = 404; f = join(DIST, '404.html'); }
    res.setHeader('Content-Type', TIPOS[extname(f)] ?? 'application/octet-stream');
    createReadStream(f).pipe(res);
  });
}).listen(puerto, '127.0.0.1', () => console.log(`Vista previa en http://127.0.0.1:${puerto}/`));
