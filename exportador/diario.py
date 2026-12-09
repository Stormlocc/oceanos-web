"""Escenas diarias de calidad de agua: un mapa por día con las escenas enmascaradas y unidas por OCEANOS."""
import json
from pathlib import Path
from oceanos.componer import last_day, write_monthly
from oceanos.escenas import SENSOR_TAG
from oceanos.web import selected
from .capas import DAILY_VARIABLES

METODO = 'media_ponderada'


def daily_members(members):
    """Copia de los productos con solo los archivos de variables diarias (calidad.tif lo lee OCEANOS aparte)."""
    return [{**m, 'variables': json.dumps([f for f in json.loads(m['variables'])
                                           if selected(Path(f).stem, DAILY_VARIABLES)])} for m in members]


def daily_scenes(catalog, config, month, trabajo):
    """Escribe en trabajo/<zona>/<sensor>/<fecha> la escena de cada día del mes y de cada zona.

    Devuelve (zona, sensor, fecha, carpeta_utm, escenas) por día con productos OK del sensor de `config`.
    No lee Rrs: la copia local no lo tiene.
    """
    sensor, aoi = SENSOR_TAG[config['family']], config['aoi']['id']
    result = []
    for zone in config['zones']:
        products = catalog.products(aoi, zone, sensor, month+'-01', last_day(month))
        for day in sorted({p['fecha'] for p in products}):
            members = daily_members([p for p in products if p['fecha'] == day])
            target = Path(trabajo)/zone/sensor/day
            write_monthly(catalog.storage, config, zone, members, METODO, target)
            result.append((zone, sensor, day, target, sorted(m['escena'] for m in members)))
    return result
