"""Vistas del mes: cada capa publicada pintada como WebP recortado al agua, con la misma rampa que el visor.

Las escalas (rampa, dominio, log o lineal) vienen de src/datos/escalas.json, que también usa el sitio.
Se pintan la turbidez, la clorofila preferida y el Kd490 mensuales, la turbidez de cada escena diaria y el FAI de
cada sargazo diario. El píxel sin dato queda transparente. La imagen es el rectángulo justo alrededor del agua
válida (con un margen), así que una costa horizontal da una lámina horizontal; su lado mayor mide LADO.
"""
import json
from pathlib import Path
import numpy as np
from osgeo import gdal, osr
from PIL import Image

ESCALAS = json.loads((Path(__file__).resolve().parent.parent/'src'/'datos'/'escalas.json').read_text())
LADO = 1024
MUESTRA = 512          # lado de la lectura reducida con que se busca el agua válida
MARGEN = 0.06
RECORTE = 0.03


def familia(variable):
    """Familia de una variable de OCEANOS, como `familiaDe` en src/datos/variables.ts."""
    if variable.startswith('TUR_'): return 'turbidez'
    if variable.startswith('SPM_'): return 'sedimentos'
    if variable.startswith('chl_'): return 'clorofila'
    if variable == 'ndci': return 'ndci'
    if 'Kd_490' in variable: return 'luz'
    if variable == 'fai': return 'sargazo'
    return None


def tabla(rampa):
    """256 colores interpolados a lo largo de la rampa (como `tabla` en src/visor/color.ts)."""
    cs = np.array([[int(h[i:i+2], 16) for i in (1, 3, 5)] for h in rampa], dtype=float)
    p = np.arange(256)/255*(len(cs)-1)
    a = np.floor(p).astype(int)
    b = np.minimum(len(cs)-1, a+1)
    f = (p-a)[:, None]
    return np.round(cs[a]+(cs[b]-cs[a])*f).astype(np.uint8)


def posicion(valores, escala):
    """Posición 0–1 de cada valor en el dominio (como `posicion` en src/datos/variables.ts)."""
    a, b = escala['dominio']
    with np.errstate(invalid='ignore', divide='ignore'):
        if escala['escala'] == 'log':
            t = (np.log(np.maximum(valores, a*1e-3))-np.log(a))/(np.log(b)-np.log(a))
        else:
            t = (valores-a)/(b-a)
    return np.clip(t, 0, 1)


def colorear(valores, escala):
    """RGBA uint8 de un arreglo de valores; NaN e infinitos quedan transparentes."""
    valores = np.asarray(valores, dtype=float)
    validos = np.isfinite(valores)
    rgba = np.zeros(valores.shape+(4,), np.uint8)
    idx = np.round(posicion(np.where(validos, valores, escala['dominio'][0]), escala)*255).astype(int)
    rgba[..., :3] = tabla(escala['rampa'])[idx]
    rgba[..., 3] = np.where(validos, 255, 0)
    return rgba


def caja(validos, margen=MARGEN, recorte=RECORTE):
    """(x0, y0, ancho, alto) del rectángulo, en celdas de `validos`, que contiene el agua válida con un margen.

    `recorte` deja fuera esa fracción de píxeles sueltos en cada borde (percentiles), para que unas pocas manchas
    lejanas no achiquen el mapa. Puede salirse del arreglo: lo que cae fuera se pinta transparente.
    Sin agua válida, todo el arreglo.
    """
    alto, ancho = validos.shape
    filas, cols = np.nonzero(validos)
    if not filas.size:
        return 0, 0, ancho, alto
    q = (100*recorte, 100*(1-recorte))
    y0, y1 = np.floor(np.percentile(filas, q[0])), np.ceil(np.percentile(filas, q[1]))+1
    x0, x1 = np.floor(np.percentile(cols, q[0])), np.ceil(np.percentile(cols, q[1]))+1
    m = margen*max(y1-y0, x1-x0)                     # el mismo margen en los cuatro lados
    return int(x0-m), int(y0-m), int(np.ceil(x1-x0+2*m)), int(np.ceil(y1-y0+2*m))


def leer(banda, x0, y0, ancho, alto, sw, sh):
    """Lee la ventana (en píxeles del nivel completo) remuestreada a sw×sh; fuera del raster, NaN."""
    out = np.full((sh, sw), np.nan, np.float32)
    ix0, iy0, ix1, iy1 = max(0, x0), max(0, y0), min(banda.XSize, x0+ancho), min(banda.YSize, y0+alto)
    if ix1 <= ix0 or iy1 <= iy0:
        return out
    ex, ey = sw/ancho, sh/alto
    ox0, oy0 = int(round((ix0-x0)*ex)), int(round((iy0-y0)*ey))
    ow = max(1, min(sw-ox0, int(round((ix1-ix0)*ex))))
    oh = max(1, min(sh-oy0, int(round((iy1-iy0)*ey))))
    datos = banda.ReadAsArray(ix0, iy0, ix1-ix0, iy1-iy0, buf_xsize=ow, buf_ysize=oh).astype(np.float32)
    nodata = banda.GetNoDataValue()
    if nodata is not None and np.isfinite(nodata):
        datos[datos == nodata] = np.nan
    out[oy0:oy0+oh, ox0:ox0+ow] = datos
    return out


def caja_wgs84(dataset, x0, y0, ancho, alto):
    """[oeste, sur, este, norte] en grados de la ventana."""
    gt = dataset.GetGeoTransform()
    xs = (gt[0]+x0*gt[1], gt[0]+(x0+ancho)*gt[1])
    ys = (gt[3]+y0*gt[5], gt[3]+(y0+alto)*gt[5])
    origen = osr.SpatialReference(); origen.ImportFromWkt(dataset.GetProjection())
    destino = osr.SpatialReference(); destino.ImportFromEPSG(4326)
    destino.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    origen.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    t = osr.CoordinateTransformation(origen, destino)
    (o, s, _), (e, n, _) = t.TransformPoint(min(xs), min(ys)), t.TransformPoint(max(xs), max(ys))
    return [round(o, 5), round(s, 5), round(e, 5), round(n, 5)]


def pintar(cog, escala, salida, lado=LADO):
    """Pinta un COG como WebP recortado al agua en `salida`; devuelve cobertura, caja_wgs84, ancho y alto.

    `cobertura` es la fracción de píxeles con valor en toda la capa (lectura reducida); el lado mayor mide `lado`.
    """
    dataset = gdal.Open(str(cog))
    banda = dataset.GetRasterBand(1)
    f = max(banda.XSize, banda.YSize)/MUESTRA
    mw, mh = max(1, round(banda.XSize/f)), max(1, round(banda.YSize/f))
    muestra = leer(banda, 0, 0, banda.XSize, banda.YSize, mw, mh)
    validos = np.isfinite(muestra)
    cx, cy, cw, ch = caja(validos)
    x0, y0 = int(cx*f), int(cy*f)
    w, h = max(1, int(round(cw*f))), max(1, int(round(ch*f)))
    e = lado/max(w, h)
    sw, sh = max(1, round(w*e)), max(1, round(h*e))
    valores = leer(banda, x0, y0, w, h, sw, sh)
    salida = Path(salida)
    salida.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(colorear(valores, escala), 'RGBA').save(salida, 'WEBP', quality=82, method=6)
    return {'cobertura': round(float(validos.mean()), 4), 'caja_wgs84': caja_wgs84(dataset, x0, y0, w, h),
            'ancho': sw, 'alto': sh}


def preferida(capas, sensor):
    """Variable de clorofila preferida entre las capas de un sensor."""
    nombres = {c['variable'] for c in capas}
    return next((v for v in ESCALAS['_clorofila_preferida'].get(sensor, []) if v in nombres), None)


def elegidas(manifiesto):
    """Capas que se pintan: turbidez, clorofila preferida y Kd490 mensuales; turbidez diaria; FAI diario."""
    capas = manifiesto['capas']
    out = []
    grupos = {}
    for c in capas:
        grupos.setdefault((c['zona'], c['sensor'], c['tipo'], c['periodo']), []).append(c)
    for (zona, sensor, tipo, _), grupo in sorted(grupos.items()):
        if tipo == 'mensual':
            tur = sorted(c['variable'] for c in grupo if familia(c['variable']) == 'turbidez')[:1]
            chl = [preferida(grupo, sensor)]
            kd = [c['variable'] for c in grupo if familia(c['variable']) == 'luz'][:1]
            quiero = set(tur+chl+kd)
        elif tipo == 'escena_diaria':
            quiero = set(sorted(c['variable'] for c in grupo if familia(c['variable']) == 'turbidez')[:1])
        else:
            quiero = {'fai'}
        out += [c for c in grupo if c['variable'] in quiero]
    return out


def vistas(salida, mes, lado=LADO):
    """Pinta las vistas de historial/<mes>/ y las añade a su manifiesto.json; devuelve la lista de vistas.

    Las rutas son relativas a historial/, como las de las capas. ValueError si el mes no está exportado.
    """
    from exportador.exportar import write_json
    historial = Path(salida)/'historial'
    archivo = historial/mes/'manifiesto.json'
    if not archivo.is_file():
        raise ValueError(f'No existe {archivo}: corra primero `python -m exportador exportar --mes {mes}`')
    manifiesto = json.loads(archivo.read_text())
    lista = []
    for capa in elegidas(manifiesto):
        relativa = Path(capa['ruta']).relative_to(mes)
        ruta = Path(mes)/'vistas'/relativa.with_suffix('.webp')
        datos = pintar(historial/capa['ruta'], ESCALAS[familia(capa['variable'])], historial/ruta, lado)
        lista.append({'capa': capa['ruta'], 'ruta': ruta.as_posix(), 'bytes': (historial/ruta).stat().st_size, **datos})
    manifiesto['vistas'] = lista
    write_json(archivo, manifiesto)
    return lista
