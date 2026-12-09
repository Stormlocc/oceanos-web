# exportador

Prepara los datos de OCEANOS para el sitio Water2Coast. OCEANOS se importa como biblioteca de solo lectura
(`PYTHONPATH`); nunca se escribe en su storage.

## Qué hace

`python -m exportador exportar` escribe en `--salida` (por defecto `datos-locales/web`) la carpeta del último mes
cerrado: COG en Web Mercator con overviews (compuesto mensual y sargazo diario con `fai` y `escena_origen`) y
`ultimo.json`. Los meses anteriores se borran. Resolución completa siempre con vecino más cercano.

```
env PYTHONPATH=.:$HOME/projects/oceanos python -m exportador exportar [--storage datos-locales/storage] \
    [--salida datos-locales/web] [--mes AAAA-MM] [--sensor S2 Landsat OLCI]
```

## Subir al bucket

`python -m exportador subir` sube `--salida` al bucket `oceanos-web` bajo `datos/` (perfil `oceanos`, región
`us-east-2`; se cambian con `--bucket`, `--perfil-aws`, `--region` o `OCEANOS_WEB_BUCKET`, `OCEANOS_AWS_PROFILE`,
`OCEANOS_AWS_REGION`). Antes de subir valida que exista `ultimo.json` y todos los archivos que cita; si no, aborta.
Orden: 1) los COG del mes (inmutables, un año de caché; se omiten si ya están con el mismo tamaño), 2) `ultimo.json`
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
