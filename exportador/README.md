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

## Pruebas

```
env PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=.:tests:$HOME/projects/oceanos:$HOME/projects/oceanos/tests \
    python -m unittest discover -s tests
```
