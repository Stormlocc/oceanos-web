# Sitio, visor y despliegue (planes 2, 3 y 4): plan de implementación

> **Para agentes:** ejecución nativa (executing-plans) con revisión final independiente de toda la rama. Los pasos usan casillas (`- [ ]`).

**Objetivo:** construir el sitio Water2Coast (Astro, ES/EN) en el mundo "Inmersión", el visor de datos que lee los COG de `ultimo.json` en el navegador y la infraestructura de despliegue (S3 + CloudFront) lista para aplicar con aprobación.

**Arquitectura:** Astro estático con rutas `/es/...` y `/en/...`. El visor es un módulo TypeScript (`src/visor/`) con MapLibre GL JS y geotiff.js; toda lectura de datos pasa por `src/visor/fuente-datos.ts` (A hoy, TiTiler mañana). Los teselas se pintan con un protocolo `cog://` de MapLibre que lee la overview del COG que corresponde al zoom y aplica la escala de color en un `canvas`. En local, un middleware de Vite sirve `datos-locales/web` en `/datos/` con soporte de `Range`.

**Stack:** Astro 5 + TypeScript, MapLibre GL JS 5, geotiff.js 2, Recursive autoalojada (`@fontsource-variable/recursive`, ejes completos), Vitest. Node 22 en `~/micromamba/envs/node` (sin sudo).

**Spec:** `docs/superpowers/specs/2026-12-09-sitio-water2coast-fase1-design.md` y el contrato visual `.impeccable/surfaces/src-pages-index-astro.md`.

## Restricciones globales

- No modificar `~/projects/oceanos` ni escribir en `/mnt/e`. Todo en este repo.
- Nada se sube a AWS ni se despliega sin aprobación explícita del usuario.
- Una sola familia: Recursive (sans para texto, `MONO` 1 para cifras). Sin fuentes del sistema como voz.
- Paleta: degradado de profundidad #A6F2E6 → #3CCFC4 → #139AA0 → #124B52 → #082E33 → #041A1D; termoclina #72E4D8; nieve #EFFCFA; dorado #F3D58A / #E3B65A / #B8862F solo para sargazo y selección; base #61949B.
- Sin emojis como íconos: candado, lupa, etc. son los íconos propios (trazo 1,6 px).
- Sin eyebrows, sin MAYÚSCULAS espaciadas, sin "→" pegado a botones, sin metadatos unidos con "·", sin sombras grises.
- Todo valor lleva unidad, sensor y fecha. Las escalas de color llevan etiquetas en palabras.
- `prefers-reduced-motion` detiene todo movimiento ambiental.
- Contraste AA; navegación por teclado; foco visible.
- No inventar cifras, testimonios, avances ni fotos del equipo. Textos por defecto marcados para revisión.
- Luz: profundidad del 10 % de luz = 2,3 / Kd490 (mediana del compuesto S2; si no hay, Landsat; nunca OLCI). Eje adaptativo de 0 a la costa más honda redondeada a 10 m; tope "más de 60 m".
- Contacto: `mailto:` a anthony.lopez7@upr.edu, roy.armstrong@upr.edu, william.hernandez@upr.edu.

## Foco de revisión

1. Un COG con extensión que no cubre toda la tesela (bordes de la zona): la tesela se pinta solo donde hay datos, sin estirarse.
2. Zoom mayor que el máximo del COG: el píxel se amplía con vecino más cercano (el valor sigue siendo el de OCEANOS).
3. Variable que no existe para el sensor (Kd490 en OLCI, sargazo en OLCI): opción desactivada con su motivo, nunca error.
4. Día sin capa (fecha en `dias` sin capa publicada): la línea de tiempo lo muestra como día sin agua válida.
5. `resumen` null o `unidades` vacías: la interfaz usa la tabla propia de unidades y no muestra "null".

---

### Tarea 1: Base Astro, fuente, i18n, datos locales

**Archivos:** `package.json`, `astro.config.mjs`, `tsconfig.json`, `src/i18n/{es,en}.json`, `src/i18n/index.ts`, `src/styles/base.css`, `src/layouts/Base.astro`, `src/components/{Encabezado,Logo,Pie,Icono}.astro`, `src/pages/index.astro`, `integraciones/datos-locales.mjs`, `tests/sitio/i18n.test.ts`.

- [ ] Rama `sitio` desde `exportador`. `npm create`-equivalente a mano: astro, typescript, maplibre-gl, geotiff, @fontsource-variable/recursive, vitest.
- [ ] `t(lang, clave)` con prueba: toda clave de `es.json` existe en `en.json` y viceversa.
- [ ] `/` redirige por `localStorage` o `navigator.language` a `/es/` o `/en/`; el botón ES/EN recuerda la elección.
- [ ] Middleware `/datos/*` con `Range` (prueba: 206 con el rango pedido).
- [ ] Logo W·2·C animado (quieto con reduced-motion y en tamaño pequeño), íconos propios como sprite.

### Tarea 2: Modelo de datos y utilidades puras

**Archivos:** `src/datos/manifiesto.ts`, `src/datos/variables.ts`, `src/datos/umbrales.json`, `src/datos/luz.ts`, `src/datos/zonas.ts`, `tests/sitio/*.test.ts`.

- [ ] `variables.ts`: familia por prefijo (`TUR_` turbidez, `SPM_` sedimentos, `chl_*` clorofila, `qaa_v6_Kd_490` luz, `fai` sargazo, `ndci`), unidades propias (FNU, g/m³, mg/m³, m⁻¹, sin unidad), escala lineal o log, rampa de color.
- [ ] `umbrales.json`: etiquetas en palabras por familia (propuestas desde literatura, `revisar: true`).
- [ ] `luz.ts`: `profundidadLuz(kd) = 2.3 / kd`; `ejeProfundidad(valores)`; pruebas con Kd 0,242 → 9,5 m, 0,514 → 4,5 m.
- [ ] `manifiesto.ts`: indexa capas por zona/sensor/tipo/variable/periodo; `capaPreferida(zona, sensor, familia, algoritmo?)`; `luzPorZona(m)` (S2 → Landsat, nunca OLCI); `diasCon(zona, sensor, familia)` con cobertura (n_validos).

### Tarea 3: Portada "Inmersión"

**Archivos:** `src/pages/[lang]/index.astro`, `src/components/portada/*`, `public/fotos/*`, `src/fotos.json` (créditos).

- [ ] Superficie: titular, eje de profundidad adaptativo, cuatro lámparas a su profundidad (datos reales de `ultimo.json` en tiempo de ejecución), botón dorado "Bajar a <costa> en el mapa", termoclina, nieve marina, rayos, arrecife.
- [ ] Termoclina: qué medimos, con el valor del mes por zona desde `resumen`.
- [ ] Arrecife: proyecto y campo (StoryMap) con fotos y créditos.
- [ ] Fondo: avances, publicaciones, equipo, socios y NASA IDS en texto.
- [ ] Móvil: eje vertical, lámparas apiladas, botón fijo abajo.

### Tarea 4: Páginas de contenido

**Archivos:** `src/pages/[lang]/{proyecto,datos,avances,publicaciones,equipo,contacto}.astro`, `src/content/**`.

- [ ] Proyecto (StoryMap), Datos y métodos (sensores, variables, compuesto, nubes y glint, fórmula de la luz, FAQ, descarga), Avances, Publicaciones (artículo de La Parguera), Equipo (14 nombres, marcadores de foto), Contacto (mailto con asunto).

### Tarea 5: Visor

**Archivos:** `src/pages/[lang]/mapa.astro`, `src/visor/{fuente-datos,teselas,color,estado,visor,panel,leyenda,linea-tiempo,pixel,area,cortina,lugares,descargas}.ts`, `src/visor/lugares.json`, `src/styles/visor.css`, `tests/sitio/{teselas,color,estado,area}.test.ts`.

- [ ] `teselas.ts`: ventana de lectura para una tesela z/x/y en el COG (prueba de borde parcial y de sobre-zoom).
- [ ] Protocolo `cog://` que pinta con la rampa y la escala.
- [ ] Panel izquierdo (preguntas, satélite = detalle, Fase 2 desactivada, zonas, avanzadas), leyenda derecha, línea de tiempo abajo (meses con candado, días con barras por cobertura, dorado el elegido, Mes completo / Por día, ▶).
- [ ] Clic: valor, unidad, palabra, n.º de observaciones y fecha de origen, mismo punto en otros sensores, escenas, copiar.
- [ ] Área dibujada: media, mediana, p10–p90, % sobre umbral, histograma, CSV.
- [ ] Cortina, buscador local, mapa base (satélite, claro, oscuro), compartir (estado en la URL), descargar (PNG, CSV, COG), guía.

### Tarea 6: Despliegue (preparado, no aplicado)

**Archivos:** `infra/cloudfront.yaml`, `infra/README.md`, `scripts/desplegar.sh`.

- [ ] CloudFormation: OAC, distribución con `/datos/*` (CORS, `Range`) y el sitio en `sitio/`, función de índice, política del bucket.
- [ ] `desplegar.sh`: build y `aws s3 sync dist/ s3://oceanos-web/sitio/` con caché; `--dry-run` por defecto.
- [ ] Validar la plantilla con `cfn-lint` si está disponible.

### Tarea 7: Verificación

- [ ] `npm test`, `npm run build`, `astro check`.
- [ ] Capturas de escritorio y móvil de portada, una página y el visor; corregir.
- [ ] Revisión final independiente de la rama (código) y revisión de acabado de impeccable; DESIGN.md.
