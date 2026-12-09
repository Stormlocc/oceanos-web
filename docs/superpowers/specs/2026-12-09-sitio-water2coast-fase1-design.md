# Sitio web Water2Coast, Fase 1: diseño

Fecha: 09-12-2026. Estado: listo para aprobación (revisado por un constructor independiente).
Fuentes de verdad que acompañan a este documento:
- `PRODUCT.md`: producto, público y restricciones.
- `.impeccable/surfaces/src-pages-index-astro.md`: contrato de dirección visual de la portada.
- Memoria del proyecto: `sitio-alcance` y `criterio-estetico`.
- `colores/`: paleta.

## 1. Intención y porqué

Water2Coast necesita un sitio propio, al estilo de CariCOOS y NASA STREAM, donde **el público general de Puerto Rico** vea cómo está el agua de sus costas y donde **el equipo científico** consulte, compare y descargue los valores. Los datos son de OCEANOS: compuestos mensuales y escenas diarias de Sentinel-2 (10 m), Landsat 8/9 (30 m) y Sentinel-3 OLCI (300 m) en cuatro zonas (Mayagüez–Cabo Rojo, La Parguera–Guánica, Ponce–Guayanilla y Fajardo–Culebra), más el sargazo diario. El sitio también cuenta el proyecto (StoryMap Water2Coast). El usuario no conoce QGIS ni OCEANOS: el visor tiene que resolver por sí solo lo que hoy exige un SIG.

**Éxito:**
- Cualquier persona entiende en segundos cómo está el agua de su costa y abre el mapa.
- Un científico obtiene el valor exacto de un píxel o de un área, sabe de qué sensor, fecha y escenas sale, y lo descarga.

## 2. Metas, no-metas y anti-metas

**Metas (Fase 1)**
- Sitio bilingüe ES/EN: abre según el idioma del navegador y tiene un botón para cambiar.
- Portada en el mundo "Inmersión", con las páginas Proyecto, Datos y métodos, Avances, Publicaciones, Equipo y Contacto.
- Visor del último mes:
  - compuesto mensual por zona y sensor;
  - escenas diarias de calidad de agua por zona y sensor;
  - sargazo diario.
- Herramientas del visor: valor por píxel, estadísticas de un área dibujada, comparación con cortina, línea de tiempo, buscador de lugares, compartir y descargar.
- Ampliación de `oceanos web` (repo `~/projects/oceanos`) para publicar lo que el sitio necesita.

**No-metas (por ahora)**
- Inicio de sesión. Se prevé para más adelante, con permisos y meses anteriores; la interfaz muestra 🔒 donde irá.
- Fase 2 (superimagen fusionada): tiene su lugar en la interfaz, desactivado.
- Series de tiempo largas, servidor de teselas (TiTiler) y API propia.

**Anti-metas (lo que haría fracasar el sitio aunque funcione)**
- Que parezca una plantilla: héroe de olas + titular + tarjetas iguales, o un "centro de control" oscuro con neón.
- Que el dato se vuelva decoración, o que un valor aparezca sin su unidad, sensor y fecha.
- Que se muestren nubes o glint como si fueran agua turbia.
- Que el sitio genere costos de servidor o de transferencia que se coman el presupuesto (créditos AWS de 100 USD y presupuesto de descargas de 15 USD/mes).
- Que se usen logotipos de la NASA o de las instituciones socias, o que se inventen testimonios, cifras o avances.

## 3. Restricciones

- **AWS:** cuenta "AWS W2C", perfil `oceanos`, us-east-2. El bucket `oceanos-web` ya existe. La sesión se renueva con `aws login --profile oceanos`.
- **Herramientas locales:** no hay Node.js instalado en WSL; hay que instalarlo antes de construir (el Node de VS Code sirvió solo para las maquetas). El disco E: con el storage de OCEANOS se monta con `sudo mount -t drvfs E: /mnt/e`.
- **Variables por sensor:**
  - Kd490 no existe para OLCI.
  - Los nombres de turbidez y SPM cambian con el sensor (`TUR_`/`SPM_` por prefijo).
  - Las clorofilas disponibles son distintas: Gons solo S2, OC3 en S2 y Landsat, OC4 solo OLCI, CI en todos.
- **Publicación:** solo el último mes. `oceanos web` borra el mes anterior.
- **Accesibilidad:**
  - Contraste AA.
  - Las escalas de los datos llevan siempre etiquetas en palabras.
  - Navegación por teclado y `prefers-reduced-motion`.
- **Repositorio:** `oceanos-web` todavía no es un repo git; el plan empieza con `git init`.

## 4. Enfoques considerados

| Enfoque | Qué es | A favor | En contra | Decisión |
|---|---|---|---|---|
| **A. Estático + mapa en el navegador** | Astro + MapLibre GL JS + geotiff.js, que leen los COG del bucket por CloudFront | Sin servidor y costo casi cero; Markdown editable; usa directamente los COG con overviews de `oceanos web` | El navegador hace el trabajo de color y estadísticas | **Elegido por el usuario** |
| B. A + TiTiler en Lambda | Teselas y consultas en el servidor | Menos carga en el navegador; sirve para series largas | Backend, costo por uso, mantenimiento | Migración futura (login y series): la lectura de datos queda detrás de una interfaz para cambiarla sin tocar el visor |
| C. Next.js + deck.gl | Aplicación React | Muy potente para visualizar | Pesada y difícil de editar para el usuario; no aporta nada con un mes de datos | Descartado |

**Mundo visual.** Se eligió con impeccable entre tres manos:
1. La primera mano (lámina serigrafiada, escala de color Forel-Ule, muro suizo, fila de pasos) se rechazó con un "otra mano".
2. La segunda (losetas criollas, carta náutica, siete segmentos) también.
3. En la mano atrevida, el usuario eligió **"Inmersión: hasta dónde llega la luz"** frente a la doble página editorial y al tablero de paletas.

La primera dirección del brainstorming, "Arrecife" (páginas claras y visor oscuro con Manrope), quedó reemplazada porque al usuario le pareció genérica.

## 5. Lo que decidió el usuario (tal como lo decidió)

- **Público:** general (comunidades costeras, público, científicos y revisores). Acceso abierto, sin login por ahora.
- **Datos:** los de la Fase 1 están validados; no se marcan como preliminares.
- **Estática:** arquitectura A, pensada para migrar a B.
- **Visor:**
  - variables en lenguaje llano;
  - satélite = nivel de detalle;
  - leyenda vertical a la derecha;
  - línea de tiempo horizontal abajo, con meses anteriores con 🔒, días del mes, "Mes completo" / "Por día" y ▶;
  - fondo con focos de degradado que derivan y oleaje tenue;
  - íconos propios minimalistas.
- **"Por día" también en calidad de agua (B):** hay que publicar las escenas diarias, pensando sobre todo en OLCI, que es casi diario.
- **Bilingüe:** idioma inicial según el navegador, con botón ES/EN.
- **Contacto:** por ahora, un enlace `mailto:` a anthony.lopez7@upr.edu, roy.armstrong@upr.edu y william.hernandez@upr.edu. El formulario con Lambda + SES llega cuando haya dominio propio, porque enviar desde AWS con remitente @upr.edu fallaría el DMARC de la UPR.
- **Valor por píxel:** el nivel completo de los COG web se exporta con remuestreo NEAREST, para que el valor mostrado y descargado sea uno real de OCEANOS. Las overviews siguen promediadas.
- **Mes publicado:** solo el último mes cerrado, que se publica una vez al mes. La línea de tiempo no marca "hoy"; el día seleccionado va en dorado.
- **Material:**
  - hay fotos de campo (las del StoryMap); no hay fotos del equipo;
  - los textos salen del StoryMap o son textos por defecto, que el usuario revisará.
- **Logotipo W·2·C:** dos olas en forma de W (agua turquesa y sargazo en mar profundo con vesículas doradas) dentro de una C abierta y delgada, con destellos de reflectancia al azar y un satélite con haz hacia las olas.
- **Paleta:**
  - `colores/` más la escala turquesa "agua preciosa" (`colores/turquesa.txt`);
  - dorados solo para sargazo y selección.
- **Tipografía:** una sola familia. Manrope rechazada. Recursive viene con el mundo elegido.
- **Mundo visual:** "Inmersión", según el contrato de dirección.

## 6. El diseño

### 6.1 Arquitectura

```text
~/projects/oceanos (Python)                 ~/projects/oceanos-web (este repo)
 (solo lectura) ← exportador/ de este repo     Astro (estático, ES/EN)
   ├─ compuesto mensual (COG 3857)              ├─ src/pages/{es,en}/...    páginas
   ├─ escenas diarias enmascaradas (nuevo)      ├─ src/content/             Markdown: avances, publicaciones, equipo
   ├─ sargazo diario (FAI)                      ├─ src/visor/               MapLibre + geotiff.js
   └─ ultimo.json (+ resúmenes por zona)        │    └─ fuente-datos.ts      interfaz de lectura (A hoy, B mañana)
        │  python -m exportador subir          └─ dist/ → s3://oceanos-web/sitio/ (o bucket propio)
        ▼                                                   │
 s3://oceanos-web/datos/<AAAA-MM>/… + ultimo.json ──── CloudFront (OAC, CORS, Range) ──── navegador
 Contacto: mailto (formulario con SES cuando haya dominio)
```

- **Interfaz de datos** (`fuente-datos.ts`): `manifiesto()`, `capa(zona, sensor, variable, periodo)`, `valorEn(lon, lat, capas)`, `estadisticas(poligono, capa)`, `serieDias(zona, sensor, variable)`.
  - Hoy (A) se implementa con geotiff.js y lecturas por rango HTTP sobre los COG.
  - Mañana (B) se reemplaza por llamadas a TiTiler sin tocar los componentes.
- **Color de los datos:** geotiff.js lee la tesela de la overview que corresponde al zoom. El color se aplica en el navegador con la escala de cada variable (un `canvas` por tesela en una fuente de MapLibre de tipo personalizada o de imagen por tesela). El valor exacto se lee del mismo COG a resolución completa.
- **i18n:** rutas `/es/...` y `/en/...`. La raíz redirige según `navigator.language` y recuerda la elección en `localStorage`. Los textos de la interfaz van en diccionarios `es.json`/`en.json` y el contenido Markdown se duplica por idioma.

### 6.2 Exportador de datos (en este repo; OCEANOS no se modifica)

Por decisión del usuario, la fase 1 (`~/projects/oceanos`) no se toca. El paquete `exportador/` de este repo usa OCEANOS como librería de solo lectura, lee del storage (una copia local en `datos-locales/storage`) y escribe en `datos-locales/web`. Las mejoras para OCEANOS quedan en `docs/sugerencias-oceanos.md`.


1. **Escenas diarias:**
   - Por zona, sensor y día, publicar las variables del visor con **la misma máscara que usan los compuestos**: bits 0–4 de `l2_flags`, descarte por glint con `discard_above` y máscara de tierra.
   - Si dos escenas del mismo día cubren la zona, se unen por píxel con el criterio de los compuestos (mejor peso de glint).
   - Formato: COG Web Mercator con overviews, como hoy.
2. **Resúmenes en `ultimo.json`:** en cada capa continua, `resumen` con mediana, p10, p90, p99, máximo y n.º de píxeles válidos; y `dias` con las fechas con imagen por zona y sensor. El sitio decide qué es "día con sargazo" aplicando su umbral a los resúmenes del FAI diario, así el umbral se cambia sin volver a exportar. Alimentan la portada y las tarjetas sin que el navegador tenga que leer rásteres.
3. **`python -m exportador subir`:** sube `datos-locales/web/` al bucket `oceanos-web` bajo `datos/`, con `Cache-Control` y borrado del mes anterior. Reutiliza `oceanos.subir.s3_client`.
4. **Remuestreo NEAREST** en el nivel completo de los COG y `chl_oc2f` en las variables publicadas.
5. Pruebas sin red, como las de OCEANOS, y documentación en `exportador/README.md`.

**Tamaño estimado:** 4–5 GB al mes en el bucket web, casi todo de S2. Se confirma con el primer `oceanos web` real.

### 6.3 Portada (mundo "Inmersión")

El contrato completo está en el surface brief. En resumen:
- **Columna de agua:** degradado de profundidad de la superficie turquesa (#A6F2E6) al fondo (#041A1D).
- **Primera pantalla:**
  - titular "¿Hasta dónde llega la luz en tu costa?" y eje de profundidad de 0 a 20 m con cifras MONO;
  - **las cuatro costas como lámparas a la profundidad de su luz**, calculada desde la mediana de Kd490 del compuesto del último mes (S2 o, si no hay, Landsat; nunca OLCI);
  - la costa elegida se enciende en dorado y su botón lleva al visor ("Bajar a Ponce en el mapa");
  - termoclina luminosa, nieve marina, rayos de sol que derivan y arrecife en silueta.
- **Secciones al bajar, como etapas de la inmersión:**
  - superficie: la primera pantalla;
  - termoclina: qué medimos (turbidez, clorofila, luz y sargazo en lenguaje llano, con el valor de este mes por zona, desde los resúmenes);
  - arrecife: el proyecto, el campo y las cuencas, del StoryMap, con fotos de campo;
  - fondo: avances, publicaciones, equipo, socios en texto y financiamiento NASA IDS (NNH22ZDA001N) en texto.
- **Movimiento:** un momento orquestado al cargar (las lámparas bajan a su profundidad) y movimiento ambiental lento. Todo se detiene con `prefers-reduced-motion`.
- **Móvil:** el eje de profundidad sigue vertical, las lámparas se apilan y el botón queda fijo abajo.

### 6.4 Visor ("Mapa", en lo hondo)

- Fondo del mundo en su tramo hondo: focos de degradado turquesa que derivan y oleaje tenue detrás del mapa.
- **Panel izquierdo:**
  - variables como preguntas ("¿Qué tan clara está el agua?" → turbidez; clorofila; "¿Hasta dónde llega la luz?" → Kd490; sargazo);
  - satélite = nivel de detalle (S2 10 m, Landsat 30 m, OLCI 300 m; las variables que no existen para un sensor aparecen desactivadas con su motivo);
  - Fusión Fase 2 desactivada;
  - "Ir a una zona";
  - "Opciones avanzadas": algoritmo de clorofila, límites de la escala, transparencia y capa de n.º de observaciones.
- **Leyenda vertical a la derecha:** escala numérica, escala en palabras, unidad, método del compuesto y opacidad.
- **Línea de tiempo horizontal abajo:**
  - meses anteriores con 🔒;
  - días del mes, con barras altas en los días con imagen del sensor elegido y en dorado el día seleccionado;
  - "Mes completo" / "Por día" y ▶ para animar.
- **Clic en un píxel:**
  - valor con unidad y etiqueta en palabras;
  - n.º de observaciones y fecha de origen (en el compuesto);
  - el mismo punto en los otros sensores;
  - escenas de origen (linaje);
  - copiar.
- **Dibujar un área:** media, mediana, p10–p90, % sobre umbral, histograma y CSV.
- **Herramientas:** buscador de lugares con índice propio (playas, municipios, cayos y bahías de las 4 zonas, en un JSON local), zoom, mi ubicación, comparación con cortina (dos sensores o dos variables), mapa base (satélite, claro u oscuro, de proveedores gratuitos con atribución), compartir (el estado va en la URL), descargar (PNG de la vista, CSV, enlace al COG) y la guía "¿Cómo leer este mapa?".
- **Íconos propios** (maqueta aprobada) y **Recursive** en todo el visor; las cifras con MONO=1.

### 6.5 Páginas de contenido

- **Proyecto:** por qué importa la calidad del agua, metas, las 4 zonas, campo, cuencas y cobertura del suelo (del StoryMap).
- **Datos y métodos:**
  - sensores y resoluciones, y qué significa cada variable;
  - cómo se arma el compuesto (media ponderada por glint), nubes y glint, máscara de tierra;
  - "la luz llega a N m" (fórmula y límites);
  - preguntas frecuentes y descarga.
- **Avances, Publicaciones y Equipo:** colecciones Markdown.
  - Equipo: los 14 nombres del StoryMap con marcadores de foto señalados.
  - Publicaciones: el artículo de La Parguera.
- **Contacto:** los tres correos y un botón `mailto:` con asunto prellenado. El formulario (Lambda + SES) queda para cuando haya dominio.
- Todas viven "cerca de la superficie": tramo claro del degradado y la misma familia tipográfica.

### 6.6 Despliegue

- **Datos:** S3 `oceanos-web` (privado) + CloudFront con OAC, CORS para el dominio del sitio y soporte de `Range`.
- **Sitio:** mismo CloudFront, otro prefijo u otro bucket. Dominio: CloudFront por defecto hasta que haya uno propio.
- **Costos:**
  - todo se sirve por CloudFront (verificar la capa gratuita vigente al desplegar);
  - alarma con el presupuesto existente, sumando CloudFront.
- **Pruebas locales:** contra un `ultimo.json` de muestra con COG pequeños de prueba. Al final, contra el bucket real (`aws login --profile oceanos`).

## 7. Decisiones que tomé yo (revisables)

- **"La luz llega a N m" = 2,3 / Kd490:** profundidad a la que queda el 10 % de la luz de 490 nm. Se explica en Datos y métodos y debe revisarlo el equipo.
- **Umbrales de las etiquetas en palabras** (turbidez, clorofila, Kd490) y **umbral de FAI para "día con sargazo":** se proponen desde la literatura y quedan marcados para revisión de Roy y William. La interfaz los lee de un archivo de configuración (`umbrales.json`).
- **Resúmenes por zona en `ultimo.json`,** calculados en OCEANOS y no en el navegador.
- **Lectura de COG en el navegador** con geotiff.js y una fuente de MapLibre propia, sin servidor de teselas.
- **Mapas base gratuitos con atribución** (p. ej. Esri World Imagery para satélite y OpenFreeMap/OSM para los vectores), sujetos a revisar sus términos de uso.
- **Escenas de origen al hacer clic en un píxel:**
  - se muestran las escenas del día `fecha_origen` (la observación de mayor peso), con la etiqueta "observación principal";
  - la lista completa de escenas del compuesto se muestra aparte, con la etiqueta "escenas del mes";
  - no se crea una capa de linaje por píxel. En sargazo, `oceanos web` exporta también `escena_origen.tif`; en la escena diaria unida se listan las escenas del día (casi siempre tiles vecinos que apenas se solapan).
- **Eje de profundidad de la portada:**
  - se adapta a los datos: va de 0 m a la profundidad de la costa más honda, redondeada a 10 m;
  - la termoclina queda a mitad del eje;
  - si un valor sale de un rango razonable (más de 60 m), la lámpara se fija abajo con "más de 60 m".
  - Con Kd490 típico de aguas claras de Puerto Rico (0,03–0,08 m⁻¹) las profundidades son de 30–75 m, así que el 0–20 m del boceto era ilustrativo.
- **Sargazo solo de S2 y Landsat:** OLCI no tiene FAI en OCEANOS. La línea de tiempo del sargazo no ofrece OLCI.
- **Clorofila OC2 de Landsat:** la variable se llama `chl_oc2f`. Se añade al filtro `VARIABLES` de `web.py`.
- **Textos y fotos del StoryMap:** se usan porque son del propio proyecto. Cada foto lleva su crédito, y las que no tengan autor claro quedan marcadas para que el usuario lo confirme.
- **Stack:** Astro + TypeScript, pruebas con Vitest y Playwright; Node LTS instalado en WSL.

## 8. Lo que queda al constructor

- La implementación concreta de la fuente de MapLibre que pinta los COG: protocolo personalizado `cog://` o `canvas` por tesela.
- La estructura de carpetas y componentes de Astro y la elección de la librería de dibujo de polígonos.
- El formato exacto de los resúmenes en `ultimo.json` (compatible con el manifiesto actual).
- El índice de lugares (lista inicial a partir de nombres conocidos de las 4 zonas).
- La infraestructura como código (CloudFormation o CDK) del CloudFront.
