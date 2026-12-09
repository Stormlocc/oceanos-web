# Sugerencias para OCEANOS (fase 1)

Son ideas que salieron al construir el sitio. **No se aplicaron**: OCEANOS no se modifica sin evaluarlo antes. Cada una dice qué cambiar, por qué y dónde. Para aplicar una, ábrela en Claude Code desde `~/projects/oceanos`.

El exportador del sitio (`oceanos-web/exportador`) ya resuelve todo esto por su cuenta, usando OCEANOS como librería de solo lectura. Si alguna sugerencia se aplica en OCEANOS, el exportador puede simplificarse.

| # | Qué | Dónde | Por qué | Prioridad |
|---|---|---|---|---|
| 1 | `web_cog` debería escribir el nivel completo con `RESAMPLING=NEAREST` y dejar `AVERAGE` solo para las overviews de las capas continuas | `oceanos/web.py`, `web_cog` | Hoy la reproyección a Web Mercator promedia píxeles, así que el valor del COG web no es exactamente el que calculó OCEANOS. Para revisores y científicos el valor de un píxel debe ser el real | Alta |
| 2 | Añadir `'chl_oc2f'` a `VARIABLES` | `oceanos/web.py` | Landsat llama `chl_oc2f` a su OC2 y la coincidencia es exacta, así que hoy esa capa no se publica | Media |
| 3 | `oceanos web` podría exportar también `escena_origen.tif` del sargazo diario | `oceanos/web.py`, `export` | Ya existe en `superimagen/sargazo/.../diario/<fecha>/` y permite decir de qué escena sale cada píxel de FAI | Media |
| 4 | Escenas diarias de calidad de agua: `write_monthly` aplicado a los productos de un día | `oceanos/web.py` (o un `oceanos web --diario`) | Es la forma de tener el "Por día" del visor con la misma máscara y la misma elección por glint que los compuestos, sin código nuevo de cálculo | Baja (el exportador del sitio ya lo hace) |
| 5 | Resumen por capa (mediana, p10–p99, máximo, n.º de válidos) y días con imagen en `ultimo.json` | `oceanos/web.py` | Le evita al navegador leer rásteres solo para mostrar cifras | Baja (el exportador del sitio ya lo hace) |
| 6 | `superimagen/calidad_agua/.../media_ponderada/` tiene archivos `*.tif.aux.xml` | Storage (los deja QGIS o `gdalinfo -stats`) | No son productos de OCEANOS. Conviene ignorarlos en `subir` o no generarlos (`GDAL_PAM_ENABLED=NO` al revisar) | Baja |
| 7 | En escenas S2, `fai.tif` y `ndvi.tif` pesan unos 42 MB frente a unos 150 KB de las variables de agua, en la misma escena | `oceanos/escenas.py` | Parece que FAI y NDVI no llevan la máscara de agua o de nubes que sí tienen las demás. Revisar si es intencional (el sargazo flota y puede quedar fuera de la máscara de agua de ACOLITE) o si se puede recortar a la zona marina | Para revisar |
| 8 | Modo de solo lectura para `Catalog` (p. ej. `Catalog(storage, readonly=True)`) | `oceanos/catalog.py`, `Catalog.__init__` | Hoy `Catalog` abre en lectura y escritura aun para leer: crea la carpeta y un catálogo vacío si la ruta está mal, activa WAL (archivos `-wal` y `-shm`), ejecuta el esquema, fija `user_version` y puede migrar y respaldar. Un lector (como el exportador del sitio) no debería escribir en el storage; hoy lo evita abriendo SQLite con `mode=ro`/`immutable=1` y sin llamar a `__init__` | Media |
| 9 | Los compuestos deberían llevar el metadato `unidades` | `oceanos/componer.py`, `writers` (el `meta` no lo incluye) | Solo los COG de escena lo guardan (`escenas.py`), así que `web.units` devuelve '' en todo compuesto y `ultimo.json` sale sin unidades. El exportador del sitio las toma de una escena miembro | Media |
| 10 | Un indicador diario de "día con sargazo" por zona, calculado por objetos: área contigua con FAI sobre un umbral (p. ej. > 0,02 y ≥ N píxeles) fuera de una franja costera de unos 100 m y lejos de bordes de nube | `oceanos/sargazo.py`, resumen diario | Los resúmenes actuales del FAI (máximo, p90) no permiten marcarlo: el máximo está siempre entre 0,1 y 0,39 por bordes de nube y costa, y el p90 nunca pasa de 0,018. Por eso el sitio muestra "días con mapa" en vez de "días con sargazo" (ver `docs/decisiones-sitio.md`) | Media |

_Las sugerencias 6 y 7 salen de mirar el mes 2026-09 en `E:\storage`._
