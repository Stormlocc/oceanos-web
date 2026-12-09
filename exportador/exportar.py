"""Copia del último mes para el sitio: COG en Web Mercator, ultimo.json y borrado de los meses anteriores."""
import json
import shutil
from pathlib import Path
from oceanos.catalog import stamp
from oceanos.escenas import SENSOR_TAG
from oceanos.web import latest_month, scenes, selected, units, wgs84_bounds
from .capas import COUNTS, DAILY_VARIABLES, VARIABLES, web_cog
from .diario import METODO, daily_scenes


def layer_names(folder, kind):
    """Variables de una carpeta de OCEANOS que se publican según el tipo de compuesto."""
    if kind == 'mensual':
        return sorted(p.stem for p in folder.glob('*.tif') if selected(p.stem, (*VARIABLES, *COUNTS)))
    return [name for name in ('fai', 'escena_origen') if (folder/(name+'.tif')).is_file()]


def rows(catalog, aoi, month, method, sensors):
    """Compuestos del mes (mensuales y sargazo diario) con su tipo, filtrados por sensor."""
    monthly = catalog.db.execute("SELECT * FROM compuestos WHERE tipo='mensual' AND aoi=? AND periodo=? AND metodo=? "
                                 'ORDER BY zona, sensor', (aoi, month, method)).fetchall()
    daily = catalog.db.execute("SELECT * FROM compuestos WHERE tipo='sargazo_diario' AND aoi=? AND periodo LIKE ? "
                               'ORDER BY zona, sensor, periodo', (aoi, month+'-%')).fetchall()
    both = [(r, 'mensual') for r in monthly] + [(r, 'sargazo_diario') for r in daily]
    return [(r, kind) for r, kind in both if not sensors or r['sensor'] in sensors]


def export_layer(catalog, row, kind, name, month, staging):
    """Escribe una capa como COG web y devuelve su entrada del manifiesto."""
    folder = catalog.storage/row['carpeta']
    parts = [row['zona'], row['sensor'], kind] + ([row['periodo']] if kind != 'mensual' else [])
    relative = Path(*parts)/(name+'.tif')
    size = web_cog(folder/(name+'.tif'), staging/relative)
    return {'zona': row['zona'], 'sensor': row['sensor'], 'tipo': kind, 'periodo': row['periodo'],
            'metodo': row['metodo'], 'variable': name, 'unidades': units(folder/(name+'.tif')),
            'ruta': f'{month}/{relative.as_posix()}', 'bytes': size, 'limites_wgs84': wgs84_bounds(staging/relative),
            'n_escenas': row['n_escenas'], 'escenas': scenes(catalog, row['id']), 'resumen': None}


def export_daily(catalog, config, month, staging, trabajo):
    """Escenas diarias de un perfil como COG web, con su entrada del manifiesto."""
    layers = []
    for zone, sensor, day, folder, escenas in daily_scenes(catalog, config, month, trabajo):
        for source in sorted(folder.glob('*.tif')):
            if not selected(source.stem, DAILY_VARIABLES):
                continue
            relative = Path(zone, sensor, 'escena_diaria', day, source.name)
            size = web_cog(source, staging/relative)
            layers.append({'zona': zone, 'sensor': sensor, 'tipo': 'escena_diaria', 'periodo': day, 'metodo': METODO,
                           'variable': source.stem, 'unidades': units(source), 'ruta': f'{month}/{relative.as_posix()}',
                           'bytes': size, 'limites_wgs84': wgs84_bounds(staging/relative), 'n_escenas': len(escenas),
                           'escenas': escenas, 'resumen': None})
    return layers


def export(catalog, aoi, salida, month=None, method='media_ponderada', configs=(), sensors=None):
    """Escribe salida/<mes>/ y salida/ultimo.json; devuelve el manifiesto.

    Construye el mes en salida/<mes>.parcial y lo renombra al final; borra los meses anteriores.
    `configs` (perfiles de OCEANOS) producen las escenas diarias; los resúmenes llegan en otra tarea.
    `sensors` limita a esos sensores. El trabajo intermedio en UTM va en salida/.trabajo y se borra al terminar.
    """
    month = month or latest_month(catalog, aoi)
    if not month:
        raise ValueError('No hay compuestos mensuales: corra oceanos run o oceanos componer primero')
    salida = Path(salida)
    staging = salida/(month+'.parcial')
    shutil.rmtree(staging, ignore_errors=True)
    layers = []
    trabajo = salida/'.trabajo'
    try:
        for row, kind in rows(catalog, aoi, month, method, sensors):
            layers += [export_layer(catalog, row, kind, name, month, staging) for name in layer_names(catalog.storage/row['carpeta'], kind)]
        for config in configs:
            if not sensors or SENSOR_TAG[config['family']] in sensors:
                layers += export_daily(catalog, config, month, staging, trabajo)
    finally:
        shutil.rmtree(trabajo, ignore_errors=True)
    if not layers:
        shutil.rmtree(staging, ignore_errors=True)
        raise ValueError(f'Sin capas que publicar para {month} con el método {method}')
    manifest = {'version': 2, 'mes': month, 'aoi': aoi, 'metodo': method, 'generado_utc': stamp(), 'crs': 'EPSG:3857',
                'capas': layers, 'bytes': sum(layer['bytes'] for layer in layers),
                'zonas_sensores': sorted({f"{l['zona']}/{l['sensor']}" for l in layers if l['tipo'] == 'mensual'}),
                'dias': {}}
    for old in salida.iterdir():
        if old.is_dir() and old != staging:
            shutil.rmtree(old)
    staging.rename(salida/month)
    (salida/'ultimo.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1, allow_nan=False))
    return manifest
