# Decisiones del sitio Water2Coast (Fase 1)

Lo que se decidió al construir el sitio y por qué. Los puntos con **Revisar** esperan la respuesta
del equipo (Roy, William). Las propuestas de cambios para OCEANOS están en `docs/sugerencias-oceanos.md`.

## Datos

1. **Se quitó "días con sargazo"; ahora se muestra "días con mapa del día".**
   - Los resúmenes del FAI no sirven para marcar un día como "con sargazo".
   - El máximo diario de cada zona está siempre entre 0,1 y 0,39, por bordes de nubes, costa y
     glint. Si se usara, todos los días saldrían positivos.
   - El p90 llega como mucho a 0,018, así que con él ningún día saldría positivo.
   - Para distinguir un día con sargazo haría falta un criterio por objetos (área contigua sobre un
     umbral, fuera de la franja costera). Ese criterio debe salir de OCEANOS: está propuesto en
     `sugerencias-oceanos.md`.
   - Mientras tanto, la línea de tiempo marca los días que tienen mapa, y cada quien mira el mapa.
2. **Profundidad de la luz = 2,3 / Kd490**, es decir, la profundidad donde queda el 10 % de la luz
   superficial.
   - Se calcula con la mediana mensual de la zona: S2 si existe, si no Landsat, nunca OLCI.
   - La mediana resume una zona donde el agua costera turbia y la oceánica clara son muy distintas.
   - **Revisar:** ¿es la mediana el valor representativo que quieren mostrar en la portada?
3. **Palabras de los colores (umbrales).** Están en `src/datos/umbrales.json`, marcados
   `revisar: true`.
   - Turbidez: 1, 2, 5 y 20 FNU.
   - Clorofila: 0,2, 0,5, 1 y 3 mg/m³.
   - Kd490: 0,06, 0,12, 0,25 y 0,5 m⁻¹.
   - FAI: 0,02 y 0,05.
   - Son cortes razonables para aguas costeras del Caribe, pero no están calibrados con las
     mediciones de campo. **Revisar** con el equipo.
4. **Valor por píxel.** Se lee del COG a resolución completa con vecino más cercano, sin
   interpolar. El mapa también se pinta con vecino más cercano.
5. **Estadísticas de área.**
   - Se calculan en el navegador sobre el nivel del COG que no pasa de 3 millones de píxeles.
   - En áreas grandes eso implica un nivel reducido (promedio), y el panel lo avisa con la
     resolución usada.
   - El "% sobre umbral" usa el tercer corte de la escala de palabras (por ejemplo, Turbia > 5 FNU).
6. **Escenas de origen.**
   - El popup lista los nombres de producto del mes.
   - Destaca la escena del día de `fecha_origen`, que es la observación de más peso.
   - En el sargazo, `escena_origen` guarda ids de catálogo que el navegador no puede convertir en
     nombres. Por eso no se muestran por píxel.
7. **Zona inicial.**
   - Sin enlace compartido, el visor abre en la zona con más agua válida de Sentinel-2 ese mes.
   - En septiembre de 2026 esa zona es Fajardo–Culebra. Ponce tiene solo un 1 % de agua válida
     por nubes y glint.

## Interfaz de datos

- Toda la lectura pasa por `FuenteDatos` (`src/visor/fuente-datos.ts`): `manifiesto()`, `url()`,
  `tesela()`, `valorEn()` y `ventana()`.
- La implementación actual (`FuenteCOG`) lee los COG con geotiff.js en workers.
- Para pasar a TiTiler en Lambda (cuando lleguen el login y las series largas) basta otra clase con
  la misma interfaz. El resto del visor no cambia.

## Lugares del buscador

- `src/visor/lugares.json` tiene 43 lugares con coordenadas **aproximadas**, puestas a mano a
  partir de mapas públicos.
- Sirven para acercar el mapa, no como referencia geográfica.
- **Revisar** con alguien que conozca la costa si falta algún lugar o alguno cae mal.

## Fotos

- Las fotos vienen del StoryMap de Water2Coast. Se convirtieron a WebP de 800 y 1600 px con la
  orientación EXIF aplicada.
- El crédito dice "Water2Coast" hasta que el equipo indique el autor de cada una (`src/fotos.ts`,
  `revisar: true`).
- No hay fotos del equipo: la página de equipo usa iniciales.

## Mapas base

- Claro y oscuro: estilos de OpenFreeMap (positron y dark), con datos de OpenStreetMap. Son
  gratuitos, sin clave y con atribución visible.
- Satélite: Esri World Imagery. Su uso público sin clave lo permiten los términos de Esri para
  usos no comerciales con atribución.
- **Revisar** si el sitio pasará a otro régimen: con dominio y tráfico propio puede convenir una
  clave de ArcGIS Location Platform o MapTiler.

## Pendiente con el equipo

- Umbrales de palabras (punto 3) y representatividad de la mediana de Kd490 (punto 2).
- Criterio del FAI para "día con sargazo" (punto 1).
- Autores de las fotos, lista de lugares, texto de Proyecto y Publicaciones (marcados con el chip
  "por revisar" en el sitio).

## Portada "Arco": hallazgos del mes (09-12-2026)

- **Cálculo:** los hallazgos se calculan en el navegador desde `ultimo.json` (`src/datos/hallazgos.ts`, funciones
  puras con pruebas). Ninguna cifra se escribe a mano. Un hallazgo que no se puede calcular se omite; por ejemplo, con
  una sola costa no hay "la más clara".
- **Sensores:**
  - Para las medianas se usa el sensor de más detalle que tenga la capa (S2, luego Landsat, luego OLCI), como en
    la tabla anterior.
  - "Un mes de nubes" cuenta solo días de Sentinel-2 o Landsat; OLCI pasa casi a diario y no distingue costas.
- **Imagen de respaldo:** si el compuesto del mes tiene menos del 5 % de píxeles con valor (`cobertura` < 0,05), la carta
  muestra la turbidez del día con más agua visible de esa costa y sensor, y lo dice en el texto. En septiembre pasa con
  Ponce–Guayanilla y La Parguera–Guánica.
- **Sargazo:** la carta de sargazo dice "días con mapa del FAI" y aclara que el mapa no confirma sargazo, igual que la
  tabla anterior (ver arriba).
- **Fotos de campo:** se muestran en color. La referencia de diseño usa blanco y negro, pero en este sitio el color es
  dato.
- **Tierra:** las imágenes de datos no tienen tierra ni costa dibujadas porque el exportador solo publica agua. Se
  presentan como láminas: lo que no es agua con dato queda del color del papel.
