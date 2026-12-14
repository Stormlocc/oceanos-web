"""Qué capas se publican y cómo se escribe cada una como COG en Web Mercator."""
from pathlib import Path
import numpy as np
from osgeo import gdal

# Variables de calidad de agua y sargazo que publica el sitio. Por prefijo si terminan en _.
VARIABLES = ('TUR_', 'SPM_', 'chl_oc', 'chl_oc2', 'chl_oc2f', 'chl_oc3', 'chl_oc4', 'chl_re_gons', 'chl_ci',
             'qaa_v6_Kd_490', 'ndci', 'fai', 'ndvi')
# Escenas diarias: las mismas variables sin los índices de sargazo.
DAILY_VARIABLES = tuple(v for v in VARIABLES if v not in ('fai', 'ndvi'))
# Capas del compuesto que acompañan a las variables (`sensor_origen` solo en la fusión multisensor).
COUNTS = ('n_observaciones', 'fecha_origen', 'sensor_origen')
DISCRETE_NAMES = (*COUNTS, 'escena_origen')
WEB_OPTIONS = ['TILING_SCHEME=GoogleMapsCompatible', 'COMPRESS=DEFLATE', 'PREDICTOR=YES', 'BLOCKSIZE=256',
               'OVERVIEWS=AUTO', 'BIGTIFF=IF_SAFER']


def discrete(path):
    """Verdadero si la capa no es continua: no es Float32, o es un conteo, una fecha o la escena de origen."""
    path = Path(path)
    dataset = gdal.Open(str(path))
    return dataset.GetRasterBand(1).DataType != gdal.GDT_Float32 or path.stem in DISCRETE_NAMES


def web_cog(source, target):
    """Reescribe un GeoTIFF como COG en Web Mercator con overviews; devuelve los bytes escritos.

    A resolución completa siempre es vecino más cercano (el valor es el de OCEANOS, sin mezclar);
    las overviews promedian solo las capas continuas.
    """
    target = Path(target)
    overviews = 'NEAREST' if discrete(source) else 'AVERAGE'
    target.parent.mkdir(parents=True, exist_ok=True)
    gdal.Translate(str(target), gdal.Open(str(source)), format='COG',
                   creationOptions=WEB_OPTIONS+['RESAMPLING=NEAREST', f'OVERVIEW_RESAMPLING={overviews}'])
    return target.stat().st_size


def summary(path):
    """Mediana, percentiles 10, 90 y 99, máximo y conteo de los valores finitos de una capa continua.

    Devuelve None si la capa es discreta o no tiene ningún valor finito. Los decimales van a 6 cifras significativas.
    """
    if discrete(path):
        return None
    values = gdal.Open(str(path)).ReadAsArray()
    values = values[np.isfinite(values)]
    if not values.size:
        return None
    p10, median, p90, p99 = np.percentile(values, [10, 50, 90, 99])
    result = {'mediana': median, 'p10': p10, 'p90': p90, 'p99': p99, 'maximo': values.max()}
    return {**{k: float(f'{float(v):.6g}') for k, v in result.items()}, 'n_validos': int(values.size)}
