# Datos reales: corrida del exportador, septiembre 2026

Corrida del 09-12-2026, con la rama `exportador`, sobre la copia local `datos-locales/storage`. La copia tiene el mes 2026-09 sin bandas Rrs y pesa 3,5 GB.

Comando:

```
python -m exportador exportar --storage datos-locales/storage --salida datos-locales/web
```

**Resultado:** 527 capas, 3 951 MB, 9 min 4 s. `ultimo.json` v2. Están las 4 zonas con los 3 sensores.

## Tamaño por sensor y tipo

| Sensor | Tipo | Capas | MB |
|---|---|---|---|
| S2 | escena_diaria | 176 | 2 181 |
| S2 | sargazo_diario | 44 | 907 |
| S2 | mensual | 48 | 724 |
| Landsat | escena_diaria | 54 | 59 |
| Landsat | sargazo_diario | 28 | 39 |
| Landsat | mensual | 40 | 37 |
| OLCI | escena_diaria | 109 | 3 |
| OLCI | mensual | 28 | 1 |

- Casi todo el peso es de S2: 3,8 GB de 3,95 GB. En S3 cuesta unos 0,09 USD al mes.
- Lo que más pesa en transferencia es lo que se descarga. Como cada COG se lee por rangos, el visor solo baja las teselas visibles.

## Validación de los COG (`gdalinfo`)

| Capa | Tamaño | Píxel | Overviews |
|---|---|---|---|
| `ponce_guayanilla/S2/mensual/qaa_v6_Kd_490.tif` | 7168 × 2560 | 9,55 m (zoom 14) | 5 niveles |
| `ponce_guayanilla/OLCI/mensual/TUR_Nechad2009_665.tif` | 512 × 512 | 305,7 m (zoom 9) | 1 nivel |

En ambas: `LAYOUT=COG`, `COMPRESSION=DEFLATE`, proyección Web Mercator (EPSG:3857).

## Días publicados por zona

Formato: días con agua válida / días con escena.

| Zona | OLCI | S2 | Landsat |
|---|---|---|---|
| Fajardo–Culebra | 7 / 19 | 9 / 9 | 3 / 4 |
| La Parguera–Guánica | 6 / 21 | 4 / 4 | 1 / 3 |
| Mayagüez–Cabo Rojo | 4 / 18 | 5 / 5 | 4 / 4 |
| Ponce–Guayanilla | 5 / 18 | 4 / 4 | 1 / 3 |

OLCI pierde días por la regla de ángulo de glint ≥ 20° de OCEANOS. El detalle está en [`analisis-diario.md`](analisis-diario.md).

## Kd490: la cifra de la portada ("la luz llega a N m")

Mediana del compuesto mensual. La profundidad es 2,3 / Kd490, la del 10 % de la luz a 490 nm.

| Zona | Sensor | Kd490 mediana (m⁻¹) | p10–p90 | Luz al 10 % |
|---|---|---|---|---|
| Ponce–Guayanilla | S2 | 0,514 | 0,41–0,64 | 4,5 m |
| La Parguera–Guánica | S2 | 0,464 | 0,34–0,63 | 5,0 m |
| Mayagüez–Cabo Rojo | S2 | 0,259 | 0,16–0,41 | 8,9 m |
| Fajardo–Culebra | S2 | 0,242 | 0,15–0,34 | 9,5 m |
| Ponce–Guayanilla | Landsat | 0,413 | 0,35–0,47 | 5,6 m |
| Mayagüez–Cabo Rojo | Landsat | 0,265 | 0,17–0,35 | 8,7 m |
| Fajardo–Culebra | Landsat | 0,286 | 0,17–0,34 | 8,0 m |
| La Parguera–Guánica | Landsat | 0,059 | 0,05–0,39 | 39 m (un solo día) |

**Para el plan 2 (portada):**
- **Eje de profundidad:** con S2 las cuatro costas quedan entre 4,5 y 9,5 m, así que un eje de 0 a 10 m las muestra todas. Se mantiene el eje que se adapta a los datos, redondeado a 10 m, porque otros meses pueden ser más claros.
- **Sensor de la portada:** S2. Landsat solo si no hay S2. La Parguera con Landsat (39 m) sale de un único día y el rango p10–p90 es enorme, así que no es representativo.
- **Revisión científica:** las medianas son altas para aguas claras del Caribe. El compuesto abarca toda la zona costera e incluye bahías y desembocaduras. Para Roy y William: ¿la portada debería usar la mediana de toda la zona, o la de una franja o un punto representativo (por ejemplo, el arrecife)?

## Unidades (vienen de las escenas de ACOLITE)

| Variable | `unidades` en el manifiesto | Lo que debe mostrar el sitio |
|---|---|---|
| TUR | FNU | FNU |
| SPM | g m-3 | g/m³ |
| chl_oc2 / oc2f / oc3 / oc4 / re_gons | mg m-3 | mg/m³ |
| chl_ci | (vacío) | mg/m³ |
| qaa_v6_Kd_490 | various | m⁻¹ |
| ndci | 1 | sin unidad (índice) |
| fai, ndvi | (vacío) | sin unidad (índice) |

ACOLITE no pone unidad a `chl_ci` y marca el Kd490 de QAA como "various". El sitio usará una tabla propia de unidades por variable, con el manifiesto como respaldo.

**Nombres de variable en las capas diarias:** cambian con el satélite. En S2 aparecen `TUR_Nechad2009_665` y `_667`; en Landsat, `_654` y `_655`. El sitio agrupa las variables por prefijo (`TUR_`, `SPM_`).
