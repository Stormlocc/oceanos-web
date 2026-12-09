// Sirve una carpeta local bajo un prefijo, con soporte de peticiones Range,
// para que el visor lea los COG en desarrollo igual que desde CloudFront.
import { createReadStream, statSync } from 'node:fs';
import { resolve, normalize, sep, extname } from 'node:path';

const TIPOS = { '.json': 'application/json', '.tif': 'image/tiff' };

export function manejador(raiz, prefijo) {
  const base = resolve(raiz);
  return (req, res, next) => {
    const url = new URL(req.url, 'http://x');
    if (!url.pathname.startsWith(prefijo)) return next();
    const rel = decodeURIComponent(url.pathname.slice(prefijo.length));
    const ruta = normalize(resolve(base, rel));
    if (ruta !== base && !ruta.startsWith(base + sep)) { res.statusCode = 403; return res.end(); }
    let st;
    try { st = statSync(ruta); } catch { res.statusCode = 404; return res.end(); }
    if (!st.isFile()) { res.statusCode = 404; return res.end(); }
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', TIPOS[extname(ruta)] ?? 'application/octet-stream');
    res.setHeader('Access-Control-Allow-Origin', '*');
    const rango = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    if (rango) {
      let ini = rango[1] === '' ? st.size - Number(rango[2]) : Number(rango[1]);
      let fin = rango[1] !== '' && rango[2] !== '' ? Number(rango[2]) : st.size - 1;
      fin = Math.min(fin, st.size - 1);
      if (ini < 0 || ini > fin) { res.statusCode = 416; res.setHeader('Content-Range', `bytes */${st.size}`); return res.end(); }
      res.statusCode = 206;
      res.setHeader('Content-Range', `bytes ${ini}-${fin}/${st.size}`);
      res.setHeader('Content-Length', fin - ini + 1);
      if (req.method === 'HEAD') return res.end();
      return createReadStream(ruta, { start: ini, end: fin }).pipe(res);
    }
    res.setHeader('Content-Length', st.size);
    if (req.method === 'HEAD') return res.end();
    createReadStream(ruta).pipe(res);
  };
}

export default function datosLocales({ raiz, prefijo }) {
  return {
    name: 'datos-locales',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => {
        const plugin = {
          name: 'datos-locales',
          configureServer(server) { server.middlewares.use(manejador(raiz, prefijo)); },
          configurePreviewServer(server) { server.middlewares.use(manejador(raiz, prefijo)); },
        };
        updateConfig({ vite: { plugins: [plugin] } });
      },
    },
  };
}
