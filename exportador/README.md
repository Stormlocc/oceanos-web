# exportador

Prepara los datos de OCEANOS para el sitio Water2Coast. OCEANOS se importa como biblioteca de solo lectura
(`PYTHONPATH`); nunca se escribe en su storage. El catálogo (`storage/catalog/catalog.sqlite`) se abre en solo
lectura (`exportador/catalogo.py`): no se crea, migra ni respalda, y si no existe el comando falla con un mensaje.

## Qué hace

Los datos del sitio van en dos árboles dentro de `--salida` (por defecto `datos-locales/web`):

| Árbol | Contenido |
|---|---|
| `historial/` | todos los meses exportados (`<mes>/…` con su `manifiesto.json`) y el índice `meses.json` |
| `publico/` | el mes que ve el público (`<mes>/…`, enlaces duros al historial) y `ultimo.json` |

Las rutas de cada manifiesto son relativas a su árbol (`<mes>/<zona>/<sensor>/…`).

### Exportar un mes

`python -m exportador exportar --mes AAAA-MM` escribe `historial/<mes>/`:
- COG en Web Mercator con overviews (compuesto mensual, escenas diarias y sargazo diario con `fai` y `escena_origen`);
- su `manifiesto.json`;
- sus vistas.

Después regenera `historial/meses.json`. No borra los otros meses: reemplaza solo el exportado, construyéndolo en
`historial/<mes>.parcial` y renombrándolo al final. Sin `--mes` toma el último con compuesto mensual.

**Restricciones de `--salida`:** debe ser una carpeta dedicada a la web. El exportador se niega (error) si es el
storage, está dentro de él o lo contiene.

**Unidades y resolución:** las unidades de cada capa se toman de las escenas miembro, porque los compuestos de
OCEANOS no las guardan. La resolución completa siempre usa vecino más cercano.

```
env PYTHONPATH=.:$HOME/projects/oceanos python -m exportador exportar [--storage datos-locales/storage] \
    [--salida datos-locales/web] [--mes AAAA-MM] [--sensor S2 Landsat OLCI Fusion]
```

### Publicar un mes

`python -m exportador publicar --mes AAAA-MM` hace de un mes del historial el mes público:
1. Crea `publico/<mes>/` con enlaces duros, que no ocupan disco.
2. Escribe `publico/ultimo.json`.
3. Al final, borra el mes público anterior.

Casos especiales:
- Si el mes no está en el historial, falla sin tocar `publico/`.
- Si ya es el público y no se volvió a exportar, no hace nada.

## Vistas (imágenes del mes)

`exportar` termina pintando las vistas del mes. `python -m exportador vistas --mes AAAA-MM` las repinta solas.

**Cómo son:**
- WebP de 1024 px en el lado mayor, en `historial/<mes>/vistas/...`.
- Recortadas al agua válida, con el mismo margen a cada lado.
- Lo que no es agua con dato queda transparente.
- Usan la misma rampa, dominio y escala que el visor (`src/datos/escalas.json`, compartido con el sitio).

**Qué se pinta:**
- del compuesto mensual, la turbidez, la clorofila preferida y el Kd490;
- de cada escena diaria, la turbidez;
- de cada sargazo diario, el FAI.

**En el manifiesto:** el manifiesto del mes gana `vistas: [{capa, ruta, bytes, cobertura, caja_wgs84, ancho, alto}]`.
`cobertura` es la fracción de píxeles con valor en toda la capa; la portada la usa para elegir imagen.

## Subir al bucket

`python -m exportador subir` sube `--salida` al bucket `oceanos-web` bajo `datos/`.
- **Destino por defecto:** perfil `oceanos`, región `us-east-2`. Se cambia con `--bucket`, `--perfil-aws` y
  `--region`, o con `OCEANOS_WEB_BUCKET`, `OCEANOS_AWS_PROFILE` y `OCEANOS_AWS_REGION`.
- **Validación previa:** antes de tocar la red comprueba:
  - `historial/meses.json`;
  - cada manifiesto, en versión 2 con capas;
  - cada archivo citado;
  - el mes público.

  Si falta algo, aborta.
- **Estructura anterior:** una carpeta sin `historial/`, con un `ultimo.json` suelto, se rechaza con un mensaje.

Orden de la subida:
1. COG y vistas del historial: inmutables, con un año de caché. Se omiten si ya están con el mismo tamaño.
2. El manifiesto de cada mes y luego `historial/meses.json`, con 5 minutos de caché.
3. El mes público, **copiado dentro de S3** desde `historial/`, sin volver a subirlo.
4. `publico/ultimo.json`.
5. **Borra lo que esté bajo `datos/` y ya no exista en local:** meses quitados, el mes público anterior y la
   estructura vieja. `datos/` es solo del exportador.

Así una subida interrumpida nunca deja un manifiesto que apunte a archivos faltantes.

```
env PYTHONPATH=.:$HOME/projects/oceanos python -m exportador subir [--salida datos-locales/web] [--bucket oceanos-web]
```

## Pruebas

```
env PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=.:tests:$HOME/projects/oceanos:$HOME/projects/oceanos/tests \
    python -m unittest discover -s tests
```
