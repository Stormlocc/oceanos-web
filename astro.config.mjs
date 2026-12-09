import { defineConfig } from 'astro/config';
import datosLocales from './integraciones/datos-locales.mjs';

// Sitio estático. En desarrollo, /datos/ sirve datos-locales/web (con Range).
export default defineConfig({
  output: 'static',
  devToolbar: { enabled: false },
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [datosLocales({ raiz: 'datos-locales/web', prefijo: '/datos/' })],
  vite: { optimizeDeps: { include: ['maplibre-gl', 'geotiff'] }, worker: { format: 'es' } },
});
