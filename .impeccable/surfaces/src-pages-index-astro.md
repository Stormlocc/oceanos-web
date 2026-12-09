---
version: 1
slug: "src-pages-index-astro"
primary_target: "src/pages/index.astro"
related_targets: []
---

# Portada (inicio) · Water2Coast

**Alcance y modo:** portada pública del sitio (ES/EN). Modo Persuade: la visita entiende qué es, por qué importa y entra al mapa de su costa.

**Audiencia y tarea:** público general de Puerto Rico y equipo científico. La acción principal es abrir el visor en la costa elegida.

**Contenido y pruebas:** valores reales del último mes desde `ultimo.json` (Kd490, turbidez, clorofila, sargazo por zona y sensor). El texto del proyecto sale del StoryMap. Las fotos de campo vienen del StoryMap; no hay fotos del equipo.

**Restricciones:** logotipo W·2·C aprobado; paleta de `colores/` (base #61949B, turquesa agua preciosa, dorado solo para sargazo y selección); una sola familia tipográfica; `prefers-reduced-motion`; móvil desde la playa.

**Dirección elegida:** Inmersión: hasta dónde llega la luz (mano atrevida, elegida por el usuario el 09-12-2026).

**Momento memorable:** las cuatro costas cuelgan como luces a la profundidad hasta donde llega la luz del sol en su agua.

**Pendiente:** umbrales de las etiquetas en palabras (literatura y revisión del equipo); la fórmula exacta de "la luz llega a N m" a partir de Kd490 (propuesta: profundidad de 10 % de luz = 2,3/Kd490), que debe aparecer explicada en Datos y métodos.

## Direction contract

THESIS: La portada es una columna de agua costera de Puerto Rico. Cada costa cuelga a la profundidad hasta donde llega la luz en su agua, calculada desde el Kd490 del último mes, y la página se recorre bajando como en una inmersión. Rechaza el héroe genérico de olas con titular y tarjetas, y también el visor oscuro de "centro de control".

OWN-WORLD: Degradado de profundidad que es el fondo de toda la página: superficie #A6F2E6 → #3CCFC4 → #139AA0 → #124B52 → #082E33 → #041A1D. Termoclina como banda turquesa luminosa #72E4D8. Nieve marina blanca (#EFFCFA) que cae como partículas. Lámpara dorada #F3D58A para la costa activa. Siluetas de arrecife en #041A1D. Recursive como única familia: sans para el texto y MONO=1 para las cifras de profundidad y los valores, al estilo de un computador de buceo. Botones como píldoras doradas o turquesa sin sombra gris. Líneas de profundidad discontinuas finas.

STORY: La visita ve de inmediato qué tan clara está el agua de cada costa (luz profunda = agua clara) y entiende que tres satélites lo miden cada mes. Al bajar pasa por la termoclina (qué medimos), el arrecife (el proyecto y el campo) y el fondo (métodos, avances y equipo). Elige una costa y la abre en el mapa.

FIRST VIEWPORT: Encabezado con marca W·2·C, navegación y ES/EN sobre la superficie. Titular "¿Hasta dónde llega la luz en tu costa?" a ~84 px, a la izquierda arriba. Bajada y botón dorado "Bajar a <costa> en el mapa" arriba a la derecha. Eje de profundidad de 0 a 20 m con cifras MONO a la izquierda y líneas discontinuas de lado a lado. Las cuatro costas como lámparas en diagonal a su profundidad, clicables; la elegida, en dorado, cambia el botón. Termoclina en ~10 m. Arrecife en silueta abajo. Nieve marina y rayos de sol que derivan despacio.

FORM: Reto dealt (mano atrevida) "mesophotic deep dive", elegido por el usuario sobre la doble página editorial, que encabezaba el sorteo; una vez fusionado ganó en los dos ejes. seed:006b8843e8720b8b

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
