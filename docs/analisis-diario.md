# ¿Conviene publicar los datos por día? (septiembre 2026)

**Recomendación: sí, por día para los tres sensores, sin publicar los días vacíos.** El que más aporta es OLCI: da unos 15–18 días útiles al mes por zona, frente a 1–5 de S2 y Landsat. Esa es justamente la razón por la que el usuario pidió la opción "Por día".

**Medida:** copia local del mes 2026-09. Para cada zona, sensor y día se contaron los píxeles de turbidez con dato y se compararon con los del compuesto mensual. La medida es aproximada: cuenta la escena antes de la máscara de glint del compuesto, por eso algunos días de OLCI pasan del 100 %.

| Zona | Sensor | Días con escena | Días útiles (≥ 20 %) | Cobertura por día (%) |
|---|---|---|---|---|
| Fajardo–Culebra | OLCI | 19 | 15 | 0 0 0 0 54 55 70 72 74 75 77 80 82 88 88 90 93 97 97 |
| Fajardo–Culebra | S2 | 9 | 5 | 0 0 0 2 78 82 84 85 92 |
| Fajardo–Culebra | Landsat | 4 | 3 | 0 54 67 71 |
| La Parguera–Guánica | OLCI | 21 | 18 | 0 0 2 55 … 96 |
| La Parguera–Guánica | S2 | 4 | 1 | 1 1 10 78 |
| La Parguera–Guánica | Landsat | 3 | 1 | 0 0 100 |
| Mayagüez–Cabo Rojo | OLCI | 18 | 16 | 0 18 51 … 122 |
| Mayagüez–Cabo Rojo | S2 | 5 | 3 | 6 10 49 89 93 |
| Mayagüez–Cabo Rojo | Landsat | 4 | 4 | 23 36 86 93 |
| Ponce–Guayanilla | OLCI | 18 | 15 | 0 1 19 52 … 96 |
| Ponce–Guayanilla | S2 | 4 | 1 | 0 0 3 98 |
| Ponce–Guayanilla | Landsat | 3 | 1 | 0 0 101 |

**Lo que implica:**
- **Costo bajo.** Las variables de agua de las escenas del mes ocupan 1,4 GB en S2, 83 MB en Landsat y 7 MB en OLCI. En el bucket web, con DEFLATE y overviews, la estimación es de 2–3 GB al mes en total, que cuestan céntimos.
- **Muchos días casi vacíos por nubes.** Un día al 0–3 % no se publica (decisión del exportador: una capa diaria sin ningún píxel válido se descarta), pero sigue apareciendo en `dias`. Así la línea de tiempo puede mostrarlo como "nublado" en vez de esconderlo.
- **En el visor:**
  - las barras de los días se dibujan con su cobertura, de modo que un día al 20 % se ve más bajo que uno al 90 %;
  - el botón ▶ recorre solo los días útiles;
  - OLCI queda como opción por defecto en "Por día", y S2 en "Mes completo".
- **OLCI no tiene Kd490 en OCEANOS.** Para "Por día" la portada sigue usando el compuesto mensual de S2 o Landsat, como se definió.

Las cifras definitivas de tamaño salen de la corrida real del exportador (tarea 5 del plan 1) y van en `docs/datos-reales.md`.
