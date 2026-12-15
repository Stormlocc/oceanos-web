"""Copia de un mes para el sitio: COG en Web Mercator en historial/<mes>/, su manifiesto y el índice meses.json."""
import json
import re
import shutil
from pathlib import Path
from oceanos.catalog import stamp
from oceanos.escenas import SENSOR_TAG
from oceanos.web import latest_month, scenes, selected, units, wgs84_bounds
from oceanos.componer import last_day
from .capas import COUNTS, DAILY_VARIABLES, VARIABLES, summary, web_cog
from .diario import METODO, daily_scenes


# Fusión multisensor de OCEANOS (fase 2): sensor propio en el manifiesto.
FUSION = 'Fusion'


def layer_names(folder, kind):
    """Variables de una carpeta de OCEANOS que se publican según el tipo de compuesto."""
    if kind == 'mensual':
        return sorted(p.stem for p in folder.glob('*.tif') if selected(p.stem, (*VARIABLES, *COUNTS)))
    if kind == 'escena_diaria':
        # Fusión a la fecha: variables diarias y de qué satélite y día viene cada píxel.
        return sorted(p.stem for p in folder.glob('*.tif')
                      if selected(p.stem, DAILY_VARIABLES) or p.stem in ('sensor_origen', 'fecha_origen'))
    return [name for name in ('fai', 'escena_origen', 'sensor_origen') if (folder/(name+'.tif')).is_file()]


def rows(catalog, aoi, month, method, sensors):
    """Compuestos del mes (mensuales y sargazo diario) con su tipo, filtrados por sensor."""
    monthly = catalog.db.execute("SELECT * FROM compuestos WHERE tipo='mensual' AND aoi=? AND periodo=? AND metodo=? "
                                 'ORDER BY zona, sensor', (aoi, month, method)).fetchall()
    daily = catalog.db.execute("SELECT * FROM compuestos WHERE tipo='sargazo_diario' AND aoi=? AND periodo LIKE ? "
                               'ORDER BY zona, sensor, periodo', (aoi, month+'-%')).fetchall()
    # La fusión «a la fecha» de OCEANOS es el día de la fusión: se publica como escena diaria.
    snapshots = catalog.db.execute("SELECT * FROM compuestos WHERE tipo='a_la_fecha' AND aoi=? AND sensor=? "
                                   'AND periodo LIKE ? ORDER BY zona, periodo', (aoi, FUSION, month+'-%')).fetchall()
    both = ([(r, 'mensual') for r in monthly] + [(r, 'sargazo_diario') for r in daily]
            + [(r, 'escena_diaria') for r in snapshots])
    return [(r, kind) for r, kind in both if not sensors or r['sensor'] in sensors]


def member_products(catalog, composite):
    """Productos de escena que entraron en un compuesto."""
    return [dict(r) for r in catalog.db.execute(
        'SELECT p.* FROM compuesto_escenas c JOIN productos_escena p ON p.id=c.producto WHERE c.compuesto=? '
        'ORDER BY p.id', (composite,))]


def layer_units(catalog, products, name, source):
    """Unidades de una variable: las de la primera escena miembro que la lleva, si no las del propio archivo, si no ''.

    Los compuestos de OCEANOS no guardan el metadato `unidades`; solo los COG de escena.
    """
    for product in products:
        path = catalog.storage/product['carpeta']/(name+'.tif') if product['carpeta'] else None
        found = units(path) if path and path.is_file() else ''
        if found:
            return found
    return units(source)


def layer_entry(catalog_row, kind, name, source, relative, month, staging, resumen, unidades=None):
    """Escribe `source` como COG web en staging/relative y devuelve su entrada del manifiesto.

    `catalog_row` aporta zona, sensor, periodo, método, n_escenas y escenas ya resueltos.
    """
    size = web_cog(source, staging/relative)
    return {'zona': catalog_row['zona'], 'sensor': catalog_row['sensor'], 'tipo': kind, 'periodo': catalog_row['periodo'],
            'metodo': catalog_row['metodo'], 'variable': name,
            'unidades': units(source) if unidades is None else unidades,
            'ruta': f'{month}/{relative.as_posix()}', 'bytes': size, 'limites_wgs84': wgs84_bounds(staging/relative),
            'n_escenas': catalog_row['n_escenas'], 'escenas': catalog_row['escenas'], 'resumen': resumen}


def export_layer(catalog, row, kind, name, month, staging):
    """Escribe una capa de un compuesto de OCEANOS como COG web y devuelve su entrada del manifiesto."""
    folder = catalog.storage/row['carpeta']
    if kind == 'escena_diaria':
        relative = Path(row['zona'], row['sensor'], kind, row['periodo'], name+'.tif')
        info = {'zona': row['zona'], 'sensor': row['sensor'], 'periodo': row['periodo'], 'metodo': row['metodo'],
                'n_escenas': row['n_escenas'], 'escenas': scenes(catalog, row['id'])}
        source = folder/(name+'.tif')
        return layer_entry(info, kind, name, source, relative, month, staging, summary(source), units(source))
    parts = [row['zona'], row['sensor'], kind] + ([row['periodo']] if kind != 'mensual' else [])
    relative = Path(*parts)/(name+'.tif')
    info = {'zona': row['zona'], 'sensor': row['sensor'], 'periodo': row['periodo'], 'metodo': row['metodo'],
            'n_escenas': row['n_escenas'], 'escenas': scenes(catalog, row['id'])}
    source = folder/(name+'.tif')
    unidades = layer_units(catalog, member_products(catalog, row['id']), name, source)
    return layer_entry(info, kind, name, source, relative, month, staging, summary(source), unidades)


def export_daily(catalog, config, month, staging, trabajo):
    """Escenas diarias de un perfil como COG web, con su entrada del manifiesto.

    El resumen sale del archivo UTM de trabajo; una capa sin ningún píxel válido no se publica.
    """
    layers, aoi = [], config['aoi']['id']
    for zone, sensor, day, folder, escenas in daily_scenes(catalog, config, month, trabajo):
        products = [p for p in catalog.products(aoi, zone, sensor, day, day) if p['escena'] in escenas]
        info = {'zona': zone, 'sensor': sensor, 'periodo': day, 'metodo': METODO, 'n_escenas': len(escenas),
                'escenas': escenas}
        for source in sorted(folder.glob('*.tif')):
            resumen = summary(source) if selected(source.stem, DAILY_VARIABLES) else None
            if resumen:
                relative = Path(zone, sensor, 'escena_diaria', day, source.name)
                unidades = layer_units(catalog, products, source.stem, source)
                layers.append(layer_entry(info, 'escena_diaria', source.stem, source, relative, month, staging, resumen, unidades))
    return layers


def days(catalog, aoi, month, layers):
    """Fechas con productos OK en el mes de cada zona/sensor publicado; en la fusión, las fechas fusionadas."""
    pairs = sorted({(l['zona'], l['sensor']) for l in layers})
    found = {}
    for zone, sensor in pairs:
        if sensor == FUSION:
            found[f'{zone}/{sensor}'] = sorted({l['periodo'] for l in layers if l['zona'] == zone and l['sensor'] == sensor
                                                and l['tipo'] in ('escena_diaria', 'sargazo_diario')})
        else:
            found[f'{zone}/{sensor}'] = sorted({p['fecha'] for p in catalog.products(aoi, zone, sensor, month+'-01',
                                                                                     last_day(month))})
    return found


ORDEN_SENSORES = ('S2', 'Landsat', 'OLCI', 'Fusion')
MES = re.compile(r'^\d{4}-\d{2}$')


def write_json(path, data):
    """Escribe JSON con un .tmp y un renombrado: quien lo lea ve el archivo viejo o el nuevo, nunca uno a medias."""
    text = json.dumps(data, ensure_ascii=False, indent=1, allow_nan=False)
    temporary = path.with_name(path.name+'.tmp')
    temporary.write_text(text)
    temporary.replace(path)


def indice(salida):
    """Escribe salida/historial/meses.json con los meses que tienen manifiesto (más reciente primero); lo devuelve."""
    historial = Path(salida)/'historial'
    meses = []
    for carpeta in sorted((p for p in historial.iterdir() if p.is_dir() and MES.match(p.name)), reverse=True):
        manifiesto = carpeta/'manifiesto.json'
        if manifiesto.is_file():
            presentes = {capa['sensor'] for capa in json.loads(manifiesto.read_text()).get('capas', [])}
            meses.append({'mes': carpeta.name, 'sensores': [s for s in ORDEN_SENSORES if s in presentes]})
    data = {'version': 1, 'meses': meses}
    write_json(historial/'meses.json', data)
    return data


def check_output(salida, storage):
    """ValueError si `salida` es el storage de OCEANOS, está dentro de él o lo contiene."""
    salida, storage = Path(salida).resolve(), Path(storage).resolve()
    if salida == storage or storage in salida.parents or salida in storage.parents:
        raise ValueError(f'--salida ({salida}) no puede ser el storage de OCEANOS ({storage}), estar dentro de él ni '
                         'contenerlo: use una carpeta propia para la web')


def publish(salida, staging, month, manifest):
    """Pone el mes en salida/historial/<mes> (reemplaza solo ese mes), escribe su manifiesto y regenera meses.json."""
    try:
        json.dumps(manifest, allow_nan=False)      # antes de tocar el mes publicado
    except ValueError:
        shutil.rmtree(staging, ignore_errors=True)
        raise
    final = staging.parent/month
    shutil.rmtree(final, ignore_errors=True)
    staging.rename(final)
    write_json(final/'manifiesto.json', manifest)
    indice(salida)


def export(catalog, aoi, salida, month=None, method='media_ponderada', configs=(), sensors=None):
    """Escribe salida/historial/<mes>/ con su manifiesto.json y regenera historial/meses.json; devuelve el manifiesto.

    Construye el mes en historial/<mes>.parcial y lo renombra al final. No borra los otros meses: reemplaza solo
    este. Las rutas del manifiesto son relativas a historial/ (<mes>/<zona>/...). No toca lo público: eso lo hace
    `publicar` (`salida` debe ser una carpeta propia).
    `configs` (perfiles de OCEANOS) producen las escenas diarias.
    `sensors` limita a esos sensores. El trabajo intermedio en UTM va en salida/.trabajo y se borra al terminar.
    """
    salida = Path(salida)
    check_output(salida, catalog.storage)
    month = month or latest_month(catalog, aoi)
    if not month:
        raise ValueError('No hay compuestos mensuales: corra oceanos run o oceanos componer primero')
    staging = salida/'historial'/(month+'.parcial')
    staging.parent.mkdir(parents=True, exist_ok=True)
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
    publish(salida, staging, month, manifest)
    return manifest
