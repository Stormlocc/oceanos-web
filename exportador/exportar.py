"""Copia del último mes para el sitio: COG en Web Mercator, ultimo.json y borrado de los meses anteriores."""
import json
import shutil
from pathlib import Path
from oceanos.catalog import stamp
from oceanos.escenas import SENSOR_TAG
from oceanos.web import latest_month, scenes, selected, units, wgs84_bounds
from oceanos.componer import last_day
from .capas import COUNTS, DAILY_VARIABLES, VARIABLES, summary, web_cog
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


def layer_entry(catalog_row, kind, name, source, relative, month, staging, resumen):
    """Escribe `source` como COG web en staging/relative y devuelve su entrada del manifiesto.

    `catalog_row` aporta zona, sensor, periodo, método, n_escenas y escenas ya resueltos.
    """
    size = web_cog(source, staging/relative)
    return {'zona': catalog_row['zona'], 'sensor': catalog_row['sensor'], 'tipo': kind, 'periodo': catalog_row['periodo'],
            'metodo': catalog_row['metodo'], 'variable': name, 'unidades': units(source),
            'ruta': f'{month}/{relative.as_posix()}', 'bytes': size, 'limites_wgs84': wgs84_bounds(staging/relative),
            'n_escenas': catalog_row['n_escenas'], 'escenas': catalog_row['escenas'], 'resumen': resumen}


def export_layer(catalog, row, kind, name, month, staging):
    """Escribe una capa de un compuesto de OCEANOS como COG web y devuelve su entrada del manifiesto."""
    folder = catalog.storage/row['carpeta']
    parts = [row['zona'], row['sensor'], kind] + ([row['periodo']] if kind != 'mensual' else [])
    relative = Path(*parts)/(name+'.tif')
    info = {'zona': row['zona'], 'sensor': row['sensor'], 'periodo': row['periodo'], 'metodo': row['metodo'],
            'n_escenas': row['n_escenas'], 'escenas': scenes(catalog, row['id'])}
    return layer_entry(info, kind, name, folder/(name+'.tif'), relative, month, staging, summary(folder/(name+'.tif')))


def export_daily(catalog, config, month, staging, trabajo):
    """Escenas diarias de un perfil como COG web, con su entrada del manifiesto.

    El resumen sale del archivo UTM de trabajo; una capa sin ningún píxel válido no se publica.
    """
    layers = []
    for zone, sensor, day, folder, escenas in daily_scenes(catalog, config, month, trabajo):
        info = {'zona': zone, 'sensor': sensor, 'periodo': day, 'metodo': METODO, 'n_escenas': len(escenas),
                'escenas': escenas}
        for source in sorted(folder.glob('*.tif')):
            resumen = summary(source) if selected(source.stem, DAILY_VARIABLES) else None
            if resumen:
                relative = Path(zone, sensor, 'escena_diaria', day, source.name)
                layers.append(layer_entry(info, 'escena_diaria', source.stem, source, relative, month, staging, resumen))
    return layers


def days(catalog, aoi, month, layers):
    """Fechas con productos OK en el mes de cada zona/sensor publicado."""
    pairs = sorted({(l['zona'], l['sensor']) for l in layers})
    return {f'{zone}/{sensor}': sorted({p['fecha'] for p in catalog.products(aoi, zone, sensor, month+'-01', last_day(month))})
            for zone, sensor in pairs}


def export(catalog, aoi, salida, month=None, method='media_ponderada', configs=(), sensors=None):
    """Escribe salida/<mes>/ y salida/ultimo.json; devuelve el manifiesto.

    Construye el mes en salida/<mes>.parcial y lo renombra al final; borra los meses anteriores.
    `configs` (perfiles de OCEANOS) producen las escenas diarias.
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
                'dias': days(catalog, aoi, month, layers)}
    for old in salida.iterdir():
        if old.is_dir() and old != staging:
            shutil.rmtree(old)
    staging.rename(salida/month)
    (salida/'ultimo.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1, allow_nan=False))
    return manifest
