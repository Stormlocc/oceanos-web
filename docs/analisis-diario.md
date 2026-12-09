# ¿Conviene publicar los datos por día? (septiembre 2026)

**Recomendación: sí, por día para los tres sensores, sin publicar los días vacíos.** Con la misma máscara de los compuestos, la corrida real de septiembre deja 4–7 días publicados de OLCI, 4–9 de S2 y 1–4 de Landsat por zona. Juntos dan una imagen cada 2–3 días en cada costa, y en total pesan unos 2,2 GB. La primera medida, antes de la máscara de glint, daba 15–18 días de OLCI; ver "Después de la máscara" al final.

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
- **En el visor:** ver "Después de la máscara" al final.
- **OLCI no tiene Kd490 en OCEANOS.** Para "Por día" la portada sigue usando el compuesto mensual de S2 o Landsat, como se definió.

Las cifras definitivas de tamaño salen de la corrida real del exportador (tarea 5 del plan 1) y van en `docs/datos-reales.md`.

## Después de la máscara (corrida real del exportador, septiembre 2026)

| Zona | OLCI | S2 | Landsat |
|---|---|---|---|
| Fajardo–Culebra | 7 de 19 | 9 de 9 | 3 de 4 |
| La Parguera–Guánica | 6 de 21 | 4 de 4 | 1 de 3 |
| Mayagüez–Cabo Rojo | 4 de 18 | 5 de 5 | 4 de 4 |
| Ponce–Guayanilla | 5 de 18 | 4 de 4 | 1 de 3 |

_Días con al menos un píxel válido / días con escena._

**Por qué OLCI pierde dos tercios de los días:**
- OCEANOS descarta los píxeles de OLCI con ángulo de glint menor que `minimum_glint_angle_deg: 20`. En septiembre, con el sol alto sobre Puerto Rico, muchas pasadas caen dentro de ese cono.
- No es un error del exportador: el compuesto mensual de OLCI tiene la misma restricción, con 3–6 observaciones por píxel como máximo y 1–4 de mediana.
- Si el equipo quiere más días de OLCI, ese umbral es el parámetro a revisar en OCEANOS. Queda en `docs/sugerencias-oceanos.md` como observación, no como cambio.

**Lo que implica para el visor:**
- "Por día" muestra todos los sensores juntos en la línea de tiempo. El color de cada barra indica el sensor y el alto, la cobertura.
- El valor por defecto es "Mes completo".
- Los días con escena pero sin agua válida aparecen como "nublado o con brillo".
