---
name: Water2Coast
description: Calidad del agua costera y sargazo en Puerto Rico, desde satélite, contada como una inmersión.
colors:
  agua-50: "#EFFCFA"
  agua-100: "#D4F8F2"
  agua-200: "#A6F2E6"
  agua-300: "#72E4D8"
  agua-400: "#3CCFC4"
  agua-500: "#1FB3AE"
  agua-600: "#139AA0"
  agua-700: "#127A80"
  agua-800: "#135F66"
  agua-900: "#124B52"
  agua-950: "#082E33"
  fondo: "#041A1D"
  panel: "#0a2c31"
  panel-2: "#0e3a40"
  flotante: "#0b3238"
  hueco: "#072428"
  base-100: "#D3E2E4"
  base-200: "#B7CFD2"
  base-300: "#9BBCC0"
  base-400: "#7EA9AE"
  base-500: "#61949B"
  base-700: "#3F6064"
  tenue: "#9cc9c4"
  tinta-2: "#1d4f55"
  oro: "#F3D58A"
  oro-2: "#E3B65A"
  oro-3: "#B8862F"
  oro-claro: "#f7e0a5"
typography:
  display:
    fontFamily: "'Recursive Variable', 'Recursive', ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.7rem, 5.9vw, 5.25rem)"
    fontWeight: 820
    lineHeight: 0.95
    letterSpacing: "-0.035em"
    fontVariation: "'MONO' 0, 'CASL' .3"
  headline:
    fontFamily: "'Recursive Variable', 'Recursive', ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.6rem, 6vw, 4.6rem)"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.035em"
    fontVariation: "'MONO' 0, 'CASL' .35"
  headline-seccion:
    fontFamily: "'Recursive Variable', 'Recursive', ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.1rem, 4.2vw, 3.6rem)"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.03em"
    fontVariation: "'MONO' 0, 'CASL' .35"
  title:
    fontFamily: "'Recursive Variable', 'Recursive', ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.6rem, 2.6vw, 2.2rem)"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.025em"
    fontVariation: "'MONO' 0, 'CASL' .35"
  title-sm:
    fontFamily: "'Recursive Variable', 'Recursive', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 720
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  body:
    fontFamily: "'Recursive Variable', 'Recursive', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.55
    fontVariation: "'MONO' 0, 'CASL' 0"
  entrada:
    fontFamily: "'Recursive Variable', 'Recursive', ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.15rem, 1.6vw, 1.4rem)"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "'Recursive Variable', 'Recursive', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.86rem"
    fontWeight: 650
    lineHeight: 1.3
  cifra:
    fontFamily: "'Recursive Variable', 'Recursive', ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.35rem, 2.1vw, 1.9rem)"
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: "0em"
    fontFeature: "'tnum' 1"
    fontVariation: "'MONO' 1, 'CASL' 0"
  cifra-sm:
    fontFamily: "'Recursive Variable', 'Recursive', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0em"
    fontFeature: "'tnum' 1"
    fontVariation: "'MONO' 1, 'CASL' 0"
rounded:
  campo: "10px"
  control: "14px"
  tarjeta: "18px"
  panel: "20px"
  foto: "22px"
  pildora: "999px"
spacing:
  margen: "clamp(20px, 4vw, 56px)"
  ancho: "1240px"
  visor-borde: "16px"
  lectura-arriba: "clamp(40px, 7vw, 96px)"
  seccion: "clamp(72px, 9vw, 130px)"
components:
  boton-oro:
    backgroundColor: "{colors.oro}"
    textColor: "{colors.agua-950}"
    rounded: "{rounded.pildora}"
    padding: "0.8em 1.4em"
    typography: "{typography.label}"
  boton-oro-hover:
    backgroundColor: "{colors.oro-claro}"
    textColor: "{colors.agua-950}"
  boton-turq:
    backgroundColor: "{colors.agua-950}"
    textColor: "{colors.agua-100}"
    rounded: "{rounded.pildora}"
    padding: "0.8em 1.4em"
  boton-turq-hover:
    backgroundColor: "{colors.agua-900}"
  boton-linea:
    backgroundColor: "transparent"
    textColor: "{colors.agua-950}"
    rounded: "{rounded.pildora}"
    padding: "0.8em 1.4em"
  zona-pildora:
    backgroundColor: "transparent"
    textColor: "{colors.agua-100}"
    rounded: "{rounded.pildora}"
    padding: "6px 11px"
  zona-pildora-activa:
    backgroundColor: "{colors.agua-300}"
    textColor: "{colors.agua-950}"
  segmento-activo:
    backgroundColor: "{colors.agua-400}"
    textColor: "{colors.agua-950}"
    rounded: "11px"
  chip:
    backgroundColor: "{colors.agua-200}"
    textColor: "{colors.agua-950}"
    rounded: "{rounded.pildora}"
    padding: "3px 10px"
  chip-oro:
    backgroundColor: "{colors.oro}"
    textColor: "{colors.agua-950}"
  panel-visor:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.agua-100}"
    rounded: "{rounded.panel}"
    padding: "18px 16px"
  flotante:
    backgroundColor: "{colors.flotante}"
    textColor: "{colors.agua-100}"
    rounded: "{rounded.tarjeta}"
    padding: "14px 16px"
    width: "300px"
  herramienta:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.base-100}"
    rounded: "13px"
    size: "44px"
  campo:
    backgroundColor: "{colors.hueco}"
    textColor: "{colors.agua-50}"
    rounded: "{rounded.campo}"
    padding: "7px 9px"
---

# Design System: Water2Coast

## Overview

**Creative North Star: "La columna de agua"**

El sitio entero es una inmersión. La profundidad no es decoración: es la estructura. Las páginas de lectura viven cerca de la superficie, en el turquesa claro y luminoso; la portada se recorre bajando por un degradado continuo (superficie, termoclina, arrecife, fondo); el visor vive en lo hondo, sobre agua casi negra. Saber dónde está uno en la columna dice qué tipo de página es: leer arriba, consultar abajo.

La materia del mundo es física y marina: degradados de profundidad, una termoclina que brilla como banda turquesa, nieve marina que cae, siluetas de arrecife que cierran las secciones, líneas de profundidad discontinuas finas y una luz dorada que marca lo elegido. Una sola familia tipográfica, Recursive, hace dos voces: sans con un toque casual para hablar, MONO tabular para medir, como un computador de buceo.

La densidad es amable en la lectura y precisa en el visor. El público general entiende de un vistazo; el científico encuentra la cifra exacta, su unidad, su sensor y su fecha sin buscar.

**Key Characteristics:**
- Profundidad como mapa del sitio: claro = lectura, hondo = datos.
- Recursive única; MONO 1 para toda cifra, CASL ~0,3 en titulares.
- Dorado escaso: sargazo, selección, foco y la única acción principal.
- Líneas discontinuas finas en lugar de reglas sólidas.
- Píldoras para acciones y elecciones; rectángulos muy redondeados para paneles y fotos.
- Íconos propios de trazo 1,6 px con un solo detalle de ola o vesícula.

## Colors

Una escala turquesa "agua preciosa" que va de la espuma al fondo, una base gris verdosa institucional para texto secundario en lo hondo, y dorados reservados.

### Primary
- **Agua preciosa** (escala `agua-50` a `agua-950`): la columna de agua misma. Los tonos 200 a 900 son las paradas del degradado de la portada (#A6F2E6 → #72E4D8 → #3CCFC4 → #1FB3AE → #139AA0 → #127A80 → #135F66 → #124B52). En el visor, `agua-400` es el estado elegido de segmentos y el botón de reproducir; `agua-300` es la termoclina, el mango de la cortina y la zona elegida.
- **Tinta de profundidad** (`agua-950`): el texto principal sobre la superficie y el texto sobre cualquier relleno claro (dorado, turquesa).

### Secondary
- **Base institucional** (`base-100` a `base-700`, desde #61949B de `colores/`): texto secundario y pie sobre el fondo oscuro (`base-200`, `base-300`), bordes de herramientas (`base-700`), asa de la hoja móvil (`base-500`), texto atenuado del visor (`base-400`).

### Tertiary
- **Lámpara dorada** (`oro`): la costa activa, el día elegido en la línea de tiempo, los valores de sargazo, la selección de texto y el botón principal.
- **Oro vivo** (`oro-2`): anillo de foco, subrayado de la página actual, borde de la barra de dibujo.
- **Oro hondo** (`oro-3`): solo como tinte de la sombra del botón dorado y del borde de la marca "por revisar".

### Neutral
- **Espuma** (`agua-50`): fondo de las páginas de lectura y color "nieve" del texto principal en lo hondo.
- **Fondo** (`fondo`): el lecho. Visor, pie, final de la portada, siluetas de arrecife.
- **Panel / Panel 2 / Flotante / Hueco** (`panel`, `panel-2`, `flotante`, `hueco`): los cuatro escalones de superficie del visor, del más hundido (`hueco`, campos y riel de segmentos) al más cercano (`flotante`, ventanas de valor, buscador, guía).
- **Tenue** (`tenue`): texto auxiliar dentro de los paneles del visor.
- **Tinta secundaria** (`tinta-2`): texto secundario sobre la superficie (≥ 7:1 sobre `agua-100`).

### Named Rules
**The Depth Rule.** El color de fondo dice la profundidad. Las páginas de lectura usan la superficie (degradado `agua-200` → `agua-100` → `agua-50`) con tinta `agua-950`; el visor y el pie usan `fondo` con texto `agua-100`. Solo la portada cruza de uno a otro, y lo hace bajando, nunca subiendo.

**The Gold-Is-Light Rule.** El dorado es la única luz cálida del mar: sargazo, lo elegido, el foco y una sola acción principal por vista. Nunca rellena superficies ni decora.

## Typography

**Display Font:** Recursive Variable (con ui-sans-serif, system-ui)
**Body Font:** Recursive Variable
**Label/Mono Font:** Recursive Variable con eje MONO = 1

**Character:** Una familia con dos voces. Los titulares usan CASL 0,3–0,35 y peso 800–820 con tracking negativo: cercanos, un poco redondos, nada corporativos. Las cifras pasan a MONO 1 tabular: profundidades, valores, unidades, fechas, años y el selector de idioma.

### Hierarchy
- **Display** (820, clamp 2,7–5,25 rem, 0,95): solo el titular de la portada, máx. 12,5ch.
- **Headline** (800, clamp 2,6–4,6 rem, 1,05): el h1 de las páginas de lectura, máx. 16ch. Los h2 de las etapas de la portada usan la variante de sección (clamp 2,1–3,6 rem).
- **Title** (800, clamp 1,6–2,2 rem): h2 de la prosa; `title-sm` (1,25 rem) para h3, nombres de costa y preguntas de variable.
- **Body** (400, 1,0625 rem, 1,55): prosa a 68ch máximo; entradillas a 46ch en `entrada`.
- **Label** (650–700, 0,82–0,9 rem): controles del visor, chips, zonas, encabezados de panel. Sin mayúsculas forzadas ni tracking abierto.
- **Cifra** (MONO 1, 650, clamp 1,35–1,9 rem): valores del mes; en ventanas de valor sube a 2 rem. `cifra-sm` para ejes, fechas y leyendas.

### Named Rules
**The Dive Computer Rule.** Todo número que mide algo va en MONO 1 con `tabular-nums` y tracking 0. Las palabras nunca van en MONO, salvo citas técnicas en la página de métodos.

**The One Family Rule.** Recursive es la única familia. La jerarquía se hace con peso, tamaño y los ejes MONO/CASL, nunca con una segunda fuente.

## Layout

Contenedor `envoltura` de hasta 1240 px con margen lateral fluido (`margen`). Las páginas de lectura apilan cabecera (h1 + entrada, cerrada por una línea discontinua) y contenido a 68ch; Datos y Proyecto agregan una columna lateral fija (índice de 240 px o fotos) que se vuelve una columna bajo 960 px.

La portada es una sola columna de agua a pantalla completa (mín. 760 px de alto): titular a la izquierda, bajada y botón a la derecha (columna de 280–380 px), y debajo el eje de profundidad de lado a lado con las costas colgadas como lámparas a su profundidad real. Las etapas siguientes usan rejilla de 12 columnas con fotos escalonadas (arrecife) y una lista con sangría creciente que baja en diagonal (fondo).

El visor ocupa `100svh` sin scroll: mapa a sangre, panel izquierdo de 300 px, leyenda de 168 px y herramientas de 44 px a la derecha, línea de tiempo de 88 px abajo, todo a 16 px del borde. Bajo 820 px el panel se vuelve una hoja que sube desde abajo (62svh, asa visible de 64 px) y la leyenda se compacta a 118 px.

Puntos de quiebre observados: 720, 820 (visor), 860 (portada y pie), 960 (lectura con columna lateral), 1060 (navegación a menú).

### Named Rules
**The Dashed Depth Line Rule.** Los separadores de listas, tablas, cabeceras y secciones son líneas discontinuas de 1 px con tinta al 20–32 % (`rgba(8,46,51,.3)` en la superficie, `rgba(239,252,250,.22–.32)` en lo hondo). Son las marcas de profundidad del mundo.

## Elevation & Depth

La profundidad la llevan los degradados y la luz, no las sombras. Sobre la superficie casi todo es plano; la única sombra es el resplandor dorado bajo el botón principal. En lo hondo, los paneles del visor son sólidos (sin vidrio ni desenfoque) y se separan del mapa con una sombra ambiental oscura larga y un filo interior turquesa de 1 px. La luz es el otro instrumento: la termoclina y las lámparas brillan con halos turquesa o dorados.

### Shadow Vocabulary
- **Resplandor dorado** (`box-shadow: 0 10px 28px -12px rgba(184,134,47,.8)`; hover `0 16px 34px -14px rgba(184,134,47,.85)`): solo bajo el botón dorado.
- **Panel hundido** (`box-shadow: 0 18px 40px -20px rgba(0,0,0,.8), inset 0 0 0 1px rgba(114,228,216,.16)`): panel, leyenda y línea de tiempo del visor.
- **Flotante** (`box-shadow: 0 24px 48px -18px rgba(0,0,0,.85), inset 0 0 0 1px rgba(114,228,216,.32)`): ventanas de valor, área y menús sobre el mapa.
- **Halo de termoclina** (`box-shadow: 0 0 34px 6px rgba(114,228,216,.65)`): banda luminosa y mango de la cortina.
- **Lámpara activa** (`box-shadow: 0 0 0 7px rgba(243,213,138,.28), 0 0 60px 20px rgba(243,213,138,.5)`): la costa elegida.
- **Viñeta del mapa** (`box-shadow: inset 0 0 120px 30px rgba(4,26,29,.75)`): oscurece los bordes del mapa hacia el fondo.

### Named Rules
**The Inset Hairline Rule.** Los bordes de paneles, píldoras de contorno y controles se dibujan como `inset 0 0 0 1px` (1,5 px para lo elegido), nunca como `border` gris. El filo es turquesa en lo hondo y `currentColor` en la superficie.

**The Warm-Glow-Only Rule.** Sobre la superficie no hay sombras grises neutras; si algo se eleva, la sombra toma el color de su luz.

## Shapes

Dos formas mandan. La píldora (999 px) para todo lo que se pulsa o se elige: botones, zonas, modos de tiempo, chips, idioma, barra de dibujo, avisos. El rectángulo muy redondeado para lo que contiene: campos 10 px, controles y filas 14 px, ventanas 18 px, paneles 20 px, fotos 22 px y hoja móvil 22 px arriba. Los círculos son para el botón de reproducir, el mango de la cortina, las lámparas y los retratos de marcador.

Los bordes de sección no son rectos: siluetas de arrecife en SVG (`fondo` o `agua-950`) cierran la superficie, el arrecife y el pie. La ola superior de la portada es una línea de espuma que se desplaza.

## Components

### Buttons
Píldoras macizas y amables, peso 750, que suben 2 px al pasar.
- **Shape:** píldora (999 px), padding 0,8em 1,4em, interlineado 1,15, ícono opcional con gap 0,6em.
- **Oro (principal):** `oro` con tinta `agua-950` y resplandor dorado. Una por vista: "Bajar a <costa> en el mapa", "Escríbenos".
- **Turq:** `agua-950` con texto `agua-100`; hover `agua-900`.
- **Línea:** transparente con filo interior 1,5 px de `currentColor`; hover tinte al 6 %. Para acciones secundarias ("Conocer el proyecto") y en la barra de dibujo.
- **Hover / Active:** `translateY(-2px)` con `--sal` (0,35 s); al pulsar, `scale(.98)`.
- **Focus:** anillo `oro-2` de 2,5 px con 3 px de separación, en todo el sitio.

### Chips
- **Style:** píldora `agua-200` con tinta `agua-950`, 0,82 rem, peso 700. Etiqueta en palabras del valor ("Clara", "Algo turbia").
- **State:** variante `chip-oro` para sargazo.

### Selectores del visor
- **Familias:** filas de 14 px de radio, ícono de 28 px, nombre en `agua-50` y pregunta en `tenue`. Elegida: tinte `agua-400` al 12 % con filo interior 1,5 px `agua-400`.
- **Sensores:** control segmentado en riel `hueco` de 14 px; segmento elegido relleno `agua-400` con tinta `agua-950`, cifra de resolución en MONO.
- **Zonas:** píldoras de contorno (filo `agua-200` al 30 %); elegida rellena `agua-300`.
- **Deshabilitado:** opacidad 0,4–0,45 y `not-allowed`, con el motivo en `oro` debajo.

### Cards / Containers
- **Corner Style:** 18–20 px.
- **Background:** escalones `panel` → `flotante` según cercanía.
- **Shadow Strategy:** panel hundido o flotante (ver Elevation & Depth).
- **Border:** filo interior turquesa, nunca borde sólido.
- **Internal Padding:** 14–18 px.
- En la superficie no hay tarjetas: la portada y las páginas de lectura usan listas con líneas discontinuas.

### Inputs / Fields
- **Style:** fondo `hueco`, borde 1 px `rgba(114,228,216,.16)`, radio 10 px, texto `agua-50`. `accent-color: agua-400` en casillas y deslizadores.
- **Buscador:** ventana flotante de 16 px con filo `agua-400`, campo sin borde, resultados en filas de 10 px con tinte turquesa al pasar o seleccionar.

### Navigation
- **Encabezado:** marca W·2·C a la izquierda; enlaces peso 560 a 1 rem; subrayado de 2 px que crece desde la izquierda al pasar y queda en `oro-2` en la página actual; "Mapa" va a peso 760. El idioma es una píldora de contorno con texto MONO.
- **Variante oscura:** sobre el visor, texto `agua-100` y acento de ícono `agua-300`.
- **Móvil (< 1060 px):** botón de menú con ola; la navegación se abre como un círculo que crece desde el botón y llena la pantalla con un degradado `agua-200` → `agua-400` → `agua-600`, enlaces a clamp 1,8–2,6 rem, peso 760.

### Íconos
Sprite propio de 24 px: trazo 1,6 px, puntas redondeadas, sin relleno. Cada ícono lleva un solo detalle de acento: una ola o punto en `--ic-acc` (turquesa) o vesículas en `--ic-oro` (dorado). Los íconos de variable (turbidez, clorofila, luz, sargazo, satélite, zona) se dibujan con el mismo lenguaje.

### Logotipo
W·2·C aprobado: dos olas en W dentro de una C abierta, con vesículas doradas, destellos al azar en el borde y un satélite que recorre la C. Variante clara y oscura; quieto en tamaños chicos, en el pie y con "reducir movimiento". El "2" del nombre va en `agua-600` (o turquesa claro en lo hondo).

### Lámparas de costa (firma)
Cada costa es un foco blanco de 21 px colgado de un hilo, a la profundidad donde llega la luz en su agua, sobre un eje de profundidad con cifras MONO y líneas discontinuas. La elegida se enciende en `oro` y subraya su nombre en dorado. La termoclina cruza a ~10 m como banda luminosa `agua-300`.

### Línea de tiempo
Barra del fondo del visor: botón circular `agua-400`, meses bloqueados con candado, mes actual en píldora tintada y barras de días cuya altura dice cuántas observaciones hay; día sin dato en rayado diagonal, día elegido en `oro`.

## Do's and Don'ts

### Do:
- **Do** poner las páginas de lectura en la superficie (`agua-50` con degradado claro) y lo que consulta datos en lo hondo (`fondo`).
- **Do** escribir toda cifra con MONO 1, `tabular-nums` y su unidad, sensor y fecha cerca.
- **Do** usar píldoras para acciones y elecciones, y rectángulos de 14–22 px para contenedores y fotos.
- **Do** separar con líneas discontinuas de 1 px al 20–32 % de opacidad.
- **Do** dibujar filos como `inset 0 0 0 1px` y lo elegido con 1,5 px.
- **Do** usar la curva `--sal` (`cubic-bezier(.16, 1, .3, 1)`) para movimiento de estado, y derivas lentas (16–52 s) para el ambiente; apagar todo con `prefers-reduced-motion`.
- **Do** dar a cada ícono nuevo el trazo 1,6 px y un único detalle de ola o vesícula.

### Don't:
- **Don't** usar dorado para rellenar superficies ni para decorar; queda para sargazo, lo elegido, el foco y la acción principal.
- **Don't** agregar una segunda familia tipográfica ni usar MONO para texto corrido.
- **Don't** poner vidrio, `backdrop-filter` ni paneles translúcidos en el visor: los paneles son sólidos.
- **Don't** poner sombras grises neutras sobre la superficie ni sombras duras desplazadas.
- **Don't** convertir las secciones de la superficie en rejillas de tarjetas.
- **Don't** poner antetítulos en mayúsculas con tracking abierto sobre los titulares.
- **Don't** usar bibliotecas de íconos ni íconos de glifo; solo el sprite propio.
- **Don't** mostrar ni nombrar el financiamiento o las instituciones socias, ni en texto ni con logotipos. Los créditos de los datos satelitales sí se mantienen.
