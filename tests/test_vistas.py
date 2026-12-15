"""Vistas: colores iguales a los del visor, transparencia sin dato, recorte y entrada del manifiesto."""
import json
import tempfile
import unittest
from pathlib import Path
import numpy as np
from osgeo import gdal, osr
from PIL import Image
from exportador.vistas import ESCALAS, caja, colorear, elegidas, familia, tabla, vistas


def cog_3857(path, valores):
    """Escribe un GeoTIFF EPSG:3857 de 10 m frente a Fajardo."""
    path.parent.mkdir(parents=True, exist_ok=True)
    ds = gdal.GetDriverByName('GTiff').Create(str(path), valores.shape[1], valores.shape[0], 1, gdal.GDT_Float32)
    ds.SetGeoTransform([-7296000, 10, 0, 2070000, 0, -10])
    srs = osr.SpatialReference(); srs.ImportFromEPSG(3857)
    ds.SetProjection(srs.ExportToWkt())
    ds.GetRasterBand(1).WriteArray(valores)
    ds.GetRasterBand(1).SetNoDataValue(float('nan'))
    ds = None


class VistasTests(unittest.TestCase):
    def test_familia_como_el_sitio(self):
        self.assertEqual(familia('TUR_Nechad2009_665'), 'turbidez')
        self.assertEqual(familia('qaa_v6_Kd_490'), 'luz')
        self.assertEqual(familia('chl_oc3'), 'clorofila')
        self.assertIsNone(familia('n_observaciones'))

    def test_extremos_de_la_rampa(self):
        esc = ESCALAS['turbidez']
        rgba = colorear(np.array([esc['dominio'][0], esc['dominio'][1], 1e6, np.nan]), esc)
        t = tabla(esc['rampa'])
        self.assertEqual(list(rgba[0, :3]), list(t[0]))
        self.assertEqual(list(rgba[1, :3]), list(t[255]))
        self.assertEqual(list(rgba[2, :3]), list(t[255]))           # fuera del dominio se satura
        self.assertEqual(rgba[3, 3], 0)                               # sin dato, transparente
        self.assertEqual(list(t[0]), [0x0b, 0x2f, 0x5b])

    def test_caja_ajusta_el_agua(self):
        # Rectángulo justo alrededor del agua: una franja horizontal queda horizontal.
        v = np.zeros((100, 200), bool)
        v[20:40, 50:150] = True
        self.assertEqual(caja(v, margen=0, recorte=0), (50, 20, 100, 20))

    def test_caja_ignora_manchas_sueltas(self):
        v = np.zeros((1000, 1000), bool)
        v[400:600, 400:600] = True
        v[5, 5] = True                                                # una mancha lejana
        x0, y0, ancho, alto = caja(v, margen=0)
        self.assertGreater(x0, 300)
        self.assertLess(max(ancho, alto), 260)

    def test_caja_sin_agua_es_todo(self):
        self.assertEqual(caja(np.zeros((10, 30), bool)), (0, 0, 30, 10))

    def test_elegidas(self):
        capas = [{'zona': 'z', 'sensor': 'S2', 'tipo': 'mensual', 'periodo': '2026-09', 'variable': v}
                 for v in ('TUR_Nechad2009_665', 'SPM_Nechad2010_665', 'chl_ci', 'chl_oc3', 'qaa_v6_Kd_490', 'n_observaciones')]
        capas += [{'zona': 'z', 'sensor': 'S2', 'tipo': 'escena_diaria', 'periodo': '2026-09-07', 'variable': v}
                  for v in ('TUR_Nechad2009_665', 'chl_oc3')]
        capas += [{'zona': 'z', 'sensor': 'S2', 'tipo': 'sargazo_diario', 'periodo': '2026-09-07', 'variable': v}
                  for v in ('fai', 'escena_origen')]
        nombres = sorted((c['tipo'], c['variable']) for c in elegidas({'capas': capas}))
        self.assertEqual(nombres, [('escena_diaria', 'TUR_Nechad2009_665'), ('mensual', 'TUR_Nechad2009_665'),
                                   ('mensual', 'chl_oc3'), ('mensual', 'qaa_v6_Kd_490'), ('sargazo_diario', 'fai')])

    def test_vistas_escribe_webp_y_manifiesto(self):
        with tempfile.TemporaryDirectory() as d:
            salida = Path(d)
            historial = salida/'historial'
            valores = np.full((300, 400), np.nan, np.float32)
            valores[100:200, 50:350] = 2.0
            cog_3857(historial/'2026-09/z/S2/mensual/TUR_Nechad2009_665.tif', valores)
            capa = {'zona': 'z', 'sensor': 'S2', 'tipo': 'mensual', 'periodo': '2026-09', 'variable': 'TUR_Nechad2009_665',
                    'ruta': '2026-09/z/S2/mensual/TUR_Nechad2009_665.tif'}
            (historial/'2026-09'/'manifiesto.json').write_text(json.dumps({'mes': '2026-09', 'capas': [capa]}))
            lista = vistas(salida, '2026-09', lado=64)
            self.assertEqual(len(lista), 1)
            v = lista[0]
            self.assertEqual(v['ruta'], '2026-09/vistas/z/S2/mensual/TUR_Nechad2009_665.webp')   # relativa a historial/
            self.assertAlmostEqual(v['cobertura'], 0.25, places=1)
            im = Image.open(historial/v['ruta'])
            self.assertEqual(im.size, (64, 26))                       # 300×100 de agua + el mismo margen a cada lado
            self.assertEqual((v['ancho'], v['alto']), im.size)
            self.assertEqual(im.mode, 'RGBA')
            self.assertEqual(im.getpixel((0, 0))[3], 0)               # margen fuera del agua: transparente
            self.assertEqual(im.getpixel((32, 10))[3], 255)
            o, s, e, n = v['caja_wgs84']
            self.assertTrue(-66 < o < e < -65 and 18 < s < n < 19)
            self.assertEqual(json.loads((historial/'2026-09'/'manifiesto.json').read_text())['vistas'], lista)

    def test_vistas_de_un_mes(self):
        with tempfile.TemporaryDirectory() as d:
            salida = Path(d)
            historial = salida/'historial'
            valores = np.full((300, 400), np.nan, np.float32)
            valores[100:200, 50:350] = 2.0
            for mes in ('2025-12', '2026-01'):
                cog_3857(historial/f'{mes}/z/S2/mensual/TUR_Nechad2009_665.tif', valores)
                capa = {'zona': 'z', 'sensor': 'S2', 'tipo': 'mensual', 'periodo': mes, 'variable': 'TUR_Nechad2009_665',
                        'ruta': f'{mes}/z/S2/mensual/TUR_Nechad2009_665.tif'}
                (historial/mes/'manifiesto.json').write_text(json.dumps({'mes': mes, 'capas': [capa]}))
            antes = (historial/'2026-01'/'manifiesto.json').read_bytes()
            vistas(salida, '2025-12', lado=64)
            self.assertIn('vistas', json.loads((historial/'2025-12'/'manifiesto.json').read_text()))
            self.assertEqual((historial/'2026-01'/'manifiesto.json').read_bytes(), antes)
            self.assertFalse((historial/'2026-01'/'vistas').exists())

    def test_vistas_de_mes_inexistente(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(ValueError):
                vistas(Path(d), '2025-12', lado=64)


if __name__ == '__main__':
    unittest.main()
