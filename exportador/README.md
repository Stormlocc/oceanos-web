# exportador

Prepara los datos de OCEANOS para el sitio Water2Coast. OCEANOS se importa como biblioteca de solo lectura
(`PYTHONPATH`); nunca se escribe en su storage. El catálogo (`storage/catalog/catalog.sqlite`) se abre en solo
lectura (`exportador/catalogo.py`): no se crea, migra ni respalda, y si no existe el comando falla con un mensaje.

## Qué hace

`python -m exportador exportar` escribe en `--salida` (por defecto `datos-locales/web`) la carpeta del último mes
cerrado: COG en Web Mercator con overviews (compuesto mensual y sargazo diario con `fai` y `escena_origen`) y
`ultimo.json`. Los meses anteriores se borran.

`--salida` debe ser una carpeta dedicada a la web: el exportador borra en ella solo las carpetas `AAAA-MM`,
`AAAA-MM.parcial` y `.trabajo` y se niega (error) si `--salida` es el storage, está dentro de él o lo contiene.
Las unidades de cada capa se toman de las escenas miembro, porque los compuestos de OCEANOS no las guardan. Resolución completa siempre con vecino más cercano.

```
env PYTHONPATH=.:$HOME/projects/oceanos python -m exportador exportar [--storage datos-locales/storage] \
    [--salida datos-locales/web] [--mes AAAA-MM] [--sensor S2 Landsat OLCI]
```

## Vistas (imágenes del mes)

`exportar` termina pintando las vistas; `python -m exportador vistas` las repinta solas a partir de `--salida`. Cada vista
es un WebP cuadrado de 1024 px en `<mes>/vistas/...`, con la misma rampa, dominio y escala que el visor
(`src/datos/escalas.json`, compartido con el sitio). Lo que no es agua con dato queda transparente. El cuadro se recorta
alrededor del agua válida, sin contar el 3 % de píxeles sueltos de cada borde. Se pintan:

- del compuesto mensual, la turbidez, la clorofila preferida y el Kd490;
- de cada escena diaria, la turbidez;
- de cada sargazo diario, el FAI.

`ultimo.json` gana `vistas: [{capa, ruta, bytes, cobertura, caja_wgs84}]`. `cobertura` es la fracción de píxeles con
valor en toda la capa; la portada la usa para elegir imagen. `subir` sube las vistas como `image/webp` inmutables.

## Subir al bucket

`python -m exportador subir` sube `--salida` al bucket `oceanos-web` bajo `datos/` (perfil `oceanos`, región
`us-east-2`; se cambian con `--bucket`, `--perfil-aws`, `--region` o `OCEANOS_WEB_BUCKET`, `OCEANOS_AWS_PROFILE`,
`OCEANOS_AWS_REGION`). Antes de subir valida que exista `ultimo.json` y todos los archivos que cita; si no, aborta.
**Borra del bucket todo lo que esté bajo `datos/` y no haya producido el exportador** (no esté en `ultimo.json`):
`datos/` es solo del exportador. Requiere un `ultimo.json` versión 2 con capas. Orden: 1) los COG del mes (inmutables, un año de caché; se omiten si ya están con el mismo tamaño), 2) `ultimo.json`
(caché de 5 minutos), 3) borra lo que ya no existe en local. Así una subida interrumpida nunca deja un manifiesto
que apunte a archivos faltantes.

```
env PYTHONPATH=.:$HOME/projects/oceanos python -m exportador subir [--salida datos-locales/web] [--bucket oceanos-web]
```

## Pruebas

```
env PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=.:tests:$HOME/projects/oceanos:$HOME/projects/oceanos/tests \
    python -m unittest discover -s tests
```
