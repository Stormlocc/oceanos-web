# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro (sitio estático) + MapLibre GL JS + geotiff.js, que leen COG del bucket S3 `oceanos-web` mediante CloudFront. Se publica en S3 + CloudFront (AWS, perfil `oceanos`, us-east-2). Decidido por el usuario el 09-12-2026 (opción A). La lectura de datos queda detrás de una interfaz para migrar más adelante a TiTiler en Lambda (opción B), cuando lleguen el inicio de sesión y las series largas.

## Users

- **Público general de Puerto Rico:** comunidades costeras, pescadores, bañistas y estudiantes que quieren saber cómo está el agua de su costa, sin conocimientos de satélites ni de SIG.
- **Científicos y revisores del proyecto Water2Coast** (Roy Armstrong, William Hernández y su equipo), gestores ambientales y la NASA, que consultan valores por píxel, comparan sensores y revisan de dónde sale cada dato.
- Más adelante, usuarios con sesión iniciada, con más permisos y más meses visibles.

## Product Purpose

Publicar los datos satelitales de calidad del agua costera y sargazo del proyecto Water2Coast en cuatro zonas de Puerto Rico: Mayagüez–Cabo Rojo, La Parguera–Guánica, Ponce–Guayanilla y Fajardo–Culebra. Junto a los datos se cuenta el proyecto: metas, trabajo de campo, avances, publicaciones, equipo y contacto. El éxito es que cualquier persona entienda en segundos cómo está el agua y que un científico pueda consultar y descargar el valor exacto.

## Positioning

Los datos son propios. Salen del sistema OCEANOS, que procesa con ACOLITE Sentinel-2 (10 m), Landsat 8/9 (30 m) y Sentinel-3 OLCI (300 m), cada sensor en su resolución nativa. Incluyen corrección de glint, máscara de tierra WorldCover, compuestos mensuales ponderados y linaje por escena. Cubren las costas del sur y el este de Puerto Rico con el detalle de 10 m que los visores globales no ofrecen.

## Operating Context

- **Fase 1 (actual):** compuesto mensual del último mes por zona y sensor (turbidez y SPM de Nechad, clorofila OC2/OC3/OC4/Gons/CI, NDCI, Kd490, con n.º de observaciones y fecha de origen), sargazo FAI diario y escenas diarias de calidad de agua por zona y sensor (OLCI es casi diario). Todo sale de `oceanos web` (repo `~/projects/oceanos`) como COG Web Mercator con overviews y `ultimo.json`.
- **Fase 2 (futura):** superimagen fusionada entre sensores. Su lugar en la interfaz ya está previsto.
- Los datos de la Fase 1 están validados según el equipo.
- Solo se publica el último mes. Los meses anteriores quedan para el inicio de sesión.

## Capabilities and Constraints

- **Visor:** elegir variable, sensor y zona; valor por píxel (valor, unidad, etiqueta en palabras, observaciones, fecha, el mismo punto en otros sensores y escenas de origen); dibujar un área con estadísticas, histograma y CSV; comparar con cortina; línea de tiempo de mes completo o por día con animación; buscador de lugares con un índice propio, sin servicios externos; mapa base; compartir enlace con el estado; descarga; guía "¿cómo leer este mapa?".
- **Bilingüe español/inglés:** abre según el idioma del navegador y tiene un botón para cambiar.
- **Contacto:** formulario que envía a anthony.lopez7@upr.edu, roy.armstrong@upr.edu y william.hernandez@upr.edu (propuesta: Lambda + SES).
- **Costo:** el presupuesto AWS es bajo (créditos FREE de 100 USD hasta 30-05-2027 y presupuesto de descargas de 15 USD/mes), así que todo lo que se pueda hacer sin servidor, se hace sin servidor.
- **Pendiente:** umbrales de las etiquetas en palabras (turbidez, clorofila, Kd490). Se propondrán desde la literatura, marcados para que el equipo los revise.

## Brand Commitments

- **Nombre:** Water2Coast. El logotipo está aprobado: W·2·C con dos olas en forma de W (agua turquesa y sargazo en mar profundo con vesículas doradas) dentro de una C abierta, con destellos de reflectancia y un satélite que recorre la C. Detalle en la memoria del proyecto y en `.superpowers/brainstorm/*/content/logo-final.html`.
- **Paleta:** `colores/` (base `#61949B`, escala turquesa "agua preciosa" de acento, dorados solo para el sargazo).
- **Mundo visual:** "Inmersión", elegido con impeccable el 09-12-2026. El sitio es una columna de agua: la superficie turquesa para las páginas de lectura y lo hondo para el visor. Reemplaza a la primera dirección, "Arrecife". El contrato está en `.impeccable/surfaces/src-pages-index-astro.md`.
- **Tipografía:** una sola familia, Recursive (sans y MONO para las cifras). Manrope fue rechazada por común.
- **Patrocinio y socios:** el sitio no los menciona, ni en texto ni con logotipos (decisión del 15-12-2026). Los créditos de los datos satelitales sí se mantienen.

## Evidence on Hand

- **Datos:** el `ultimo.json` y los COG que produce `oceanos web`. Las cifras del ensayo de enero de 2026 están en `~/projects/oceanos/docs/05_resultados.md`.
- **Textos del proyecto:** StoryMap "Watersheds, Water Quality, and Coastal Communities" (https://storymaps.arcgis.com/stories/3b758fd29b3842209d1540f035f2b3f3, borrador en inglés). Incluye las metas, la calidad del agua costera, el muestreo de campo, las cuencas, la cobertura del suelo, los logros (un artículo, "Bio-optical water quality trends and back-reef benthic community structure in southwestern Puerto Rico") y los 14 integrantes del equipo.
- **Fotos de campo:** existen, las del StoryMap. **No hay fotos del equipo:** usar marcadores de posición señalados y no inventar retratos.
- No inventar testimonios, cifras ni avances. Los textos por defecto quedan marcados para que el usuario los revise.

## Product Principles

1. **El dato manda.** Todo el sitio existe para que los datos se vean, se entiendan y se puedan consultar.
2. **Lenguaje llano primero, profundidad a un clic.** Cada variable responde una pregunta sencilla y el detalle técnico queda disponible sin estorbar.
3. **Honestidad sobre el origen.** Cada valor dice de qué satélite, de qué fecha y de cuántas observaciones sale.
4. **Liviano y barato de operar.** Estático, sin servidor mientras se pueda, y listo para crecer hacia el inicio de sesión y la Fase 2 sin rehacerse.

## Accessibility & Inclusion

Bilingüe. Contraste suficiente sobre fondos claros y oscuros. Las escalas de color de los datos no dependen solo del matiz y siempre tienen etiquetas en palabras. Navegación por teclado. Se respeta `prefers-reduced-motion`. Uso cómodo en el móvil desde la playa.
