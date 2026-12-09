---
titulo: Datos y métodos
entrada: De dónde sale cada color del mapa, qué significa y cuánto se puede confiar en él.
revisar: true
---

<h2 id="sensores">Tres satélites, tres niveles de detalle</h2>

| Satélite | Detalle | Pasa | Lo que aporta |
|---|---|---|---|
| Sentinel-2 (A, B y C) | 10 m | cada 2–5 días | El detalle fino de bahías, arrecifes y desembocaduras |
| Landsat 8 y 9 | 30 m | cada 8 días | Una segunda mirada fina con otra órbita |
| Sentinel-3 OLCI | 300 m | casi a diario | Muchas pasadas, pero cada píxel cubre 9 hectáreas |

Cada sensor se publica en su resolución nativa: no se mezclan ni se remuestrean entre sí. La fusión de sensores llegará en la Fase 2.

<h2 id="variables">Qué mide cada variable</h2>

- **Turbidez** (FNU, Nechad 2009). Qué tan turbia está el agua por partículas en suspensión. Sube con las plumas de los ríos tras la lluvia.
- **Sedimentos en suspensión** (g/m³, Nechad 2010). La masa de partículas en el agua; se elige en «Opciones avanzadas».
- **Clorofila** (mg/m³). Fitoplancton en el agua. Hay varios algoritmos y cada sensor tiene los suyos: OC3 (Sentinel-2 y Landsat), OC2, OC4 (OLCI), Gons (solo Sentinel-2) y CI de Hu (todos). El mapa usa OC3 en Sentinel-2 y Landsat, y OC4 en OLCI; los demás se eligen en «Opciones avanzadas».
- **NDCI.** Índice de clorofila con la banda del borde rojo; no tiene unidad. Solo Sentinel-2 y OLCI.
- **Atenuación de la luz, Kd490** (m⁻¹, QAA v6). Cuánto se apaga la luz azul verdosa por cada metro de agua. Solo Sentinel-2 y Landsat.
- **Sargazo, FAI.** El índice de algas flotantes compara el infrarrojo cercano con una línea de base entre el rojo y el infrarrojo de onda corta. Las balsas de sargazo lo elevan. OLCI no tiene la banda de 1610 nm que hace falta.

Todas salen de ACOLITE, con corrección atmosférica por espectro oscuro y corrección del reflejo del sol (glint) con las bandas del infrarrojo de onda corta.

<h2 id="compuesto">Cómo se arma el compuesto del mes</h2>

1. **Una observación por día.** Si dos imágenes de la misma pasada cubren un píxel, se queda la de menos reflejo del sol, para no contar dos veces el mismo momento.
2. **Media ponderada por reflejo.** Los días se promedian con un peso que depende del reflejo de referencia en el infrarrojo de onda corta: peso completo hasta 0,005, baja en línea recta hasta 0 en 0,02 y, por encima, la observación no entra.
3. **Lo que queda guardado.** Cada píxel del compuesto lleva el número de observaciones que lo forman y la fecha de la observación de más peso. El mapa lo muestra al tocar el agua.

Las **escenas diarias** usan las mismas máscaras y el mismo criterio que el compuesto, aplicados a un solo día.

<h2 id="mascaras">Nubes, reflejo del sol y tierra</h2>

Un píxel no entra cuando ACOLITE lo marca como infrarrojo de onda corta alto (no es agua o tiene reflejo sin corregir), cirro, nube (reflectancia alta en el techo de la atmósfera), reflectancia del agua negativa o fuera de la escena. Tampoco entra si ACOLITE no pudo corregir el reflejo. En OLCI, que no tiene infrarrojo de onda corta, se descartan las observaciones con ángulo de reflejo menor de 20°.

La tierra se quita con una máscara fija de ESA WorldCover a 10 m, no con un umbral de banda.

**Lo que no tiene color en el mapa no es agua turbia: es tierra, nube o reflejo.** Por eso hay días con pocos píxeles: el satélite pasó, pero el cielo no dejó ver.

<h2 id="luz">«La luz llega a N m»</h2>

La luz se apaga con la profundidad siguiendo I(z) = I₀ · e<sup>−Kd·z</sup>. La profundidad a la que queda el 10 % de la luz de 490 nm es:

> z₁₀ = ln(10) / Kd490 ≈ 2,3 / Kd490

La portada usa la **mediana de Kd490 del compuesto del mes** de cada zona: la de Sentinel-2 o, si no hay, la de Landsat. Nunca la de OLCI, porque OCEANOS no calcula Kd490 para OLCI.

Límites que hay que tener en cuenta:

- Es la mediana de **toda la zona costera**, con bahías, desembocaduras y aguas someras. En mar abierto la luz llega mucho más hondo.
- Donde el fondo se ve a través del agua, Kd490 puede salir sesgado.
- Es una sola longitud de onda; los corales usan un rango más amplio de luz.
- Si el cálculo pasa de 60 m, la portada lo muestra como «más de 60 m».

<h2 id="escala">Las palabras de la leyenda</h2>

Cada escala de color tiene etiquetas en palabras («clara», «algo turbia», «turbia»…). Los cortes son una propuesta desde la literatura y están pendientes de revisión por el equipo científico:

| Variable | Cortes |
|---|---|
| Turbidez (FNU) | 1 · 2 · 5 · 20 |
| Sedimentos (g/m³) | 1 · 3 · 10 · 30 |
| Clorofila (mg/m³) | 0,2 · 0,5 · 1 · 3 |
| Kd490 (m⁻¹) | 0,06 · 0,12 · 0,25 · 0,5 |
| FAI | 0,02 · 0,05 |

<h2 id="sargazo">Sargazo</h2>

Cada día con imagen de Sentinel-2 o Landsat tiene su mapa de FAI. Si dos escenas del día cubren el mismo píxel, se queda el FAI más alto. El sitio todavía **no marca «días con sargazo»**: el FAI de fondo cambia de un día a otro y un umbral sobre toda la zona daría falsas alarmas. Ese criterio queda para el equipo científico.

<h2 id="preguntas">Preguntas frecuentes</h2>

**¿Por qué solo un mes?** El sitio publica el último mes cerrado. Los meses anteriores llegarán con el inicio de sesión.

**¿Por qué un satélite dice una cosa y otro otra?** Ven a resoluciones distintas, pasan en días distintos y sus algoritmos usan bandas distintas. Comparar con la cortina ayuda a entender esas diferencias.

**¿El valor del mapa es el real?** Sí. Al tocar el agua se lee el valor del píxel tal como lo calculó OCEANOS, sin remuestrear. Al alejarse, el mapa muestra promedios para dibujar más rápido.

**¿Por qué hay huecos?** Son tierra, nubes o reflejo del sol. Ver arriba.

<h2 id="descarga">Descarga</h2>

En el mapa, el botón de descarga entrega la imagen de la vista (PNG), los valores de un área dibujada (CSV) y la capa completa en GeoTIFF optimizado para la nube (COG, EPSG:3857). Los datos se procesan con OCEANOS y ACOLITE a partir de Sentinel-2 y Sentinel-3 (Copernicus) y Landsat 8/9 (USGS/NASA).
