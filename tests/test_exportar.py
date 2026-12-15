"""Exportador: COG web con valor exacto, compuesto mensual y sargazo con escena_origen."""
import json
import tempfile
import unittest
from unittest import mock
from pathlib import Path
import numpy as np
from osgeo import gdal
from oceanos.catalog import Catalog
from oceanos.escenas import write_cog
from oceanos.native import scene_identity
import sin_red
from exportador.capas import discrete, summary
from exportador.exportar import export

setUpModule, tearDownModule = sin_red.setUpModule, sin_red.tearDownModule

AOI = 'water2coast_v1'
GRID = {'epsg': 32620, 'resolution_m': 10, 'xrange_m': [210000, 216000], 'yrange_m': [2030000, 2024000],
        'shape_yx': [600, 600], 'geotransform': [210000, 10, 0, 2030000, 0, -10]}
SCENE = 'S2A_MSIL1C_20260920T150731_N0512_R082_T20QKF_20260920T214630.SAFE'


class ExportarTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.cat = Catalog(Path(self.temp.name)/'storage')
        self.storage = self.cat.storage
        self.out = Path(self.temp.name)/'web'
        self.cat.upsert_scene({'provider': 'CDSE', 'product': SCENE, 'format': 'SAFE', 'identity': scene_identity(SCENE)})
        scene_dir = Path('superimagen')/'escenas'/'fajardo_culebra'/'S2'/'2026-09-20_T20QKF'
        self.values = np.random.default_rng(1).random((600, 600)).astype(np.float32)
        self.values[:100] = np.nan
        self.checkerboard = np.where((np.indices((600, 600)).sum(axis=0) % 2) == 0, 7, 9).astype(np.int32)   # AVERAGE daría 8
        (self.storage/scene_dir).mkdir(parents=True)
        for name, unit in (('chl_oc3', 'mg m-3'), ('fai', 'adim')):    # solo las escenas llevan `unidades`
            write_cog(self.storage/scene_dir/(name+'.tif'), [self.values], GRID, metadata={'unidades': unit})
        product = self.cat.record_product(SCENE, 'fajardo_culebra', AOI, estado='OK', sensor='S2', fecha='2026-09-20',
                                          carpeta=str(scene_dir), variables=['chl_oc3.tif', 'fai.tif'])
        for kind, period, method, names in (('mensual', '2026-09', 'media_ponderada', ['chl_oc3', 'Rrs_443', 'peso_total']),
                                            ('mensual', '2026-08', 'media_ponderada', ['chl_oc3']),
                                            ('mensual', '2026-09', 'mejor_pixel', ['chl_oc3']),
                                            ('sargazo_diario', '2026-09-20', 'maximo_fai', ['fai', 'ndvi'])):
            folder = (Path('superimagen')/'calidad_agua'/'fajardo_culebra'/'S2'/kind/period/method if kind == 'mensual'
                      else Path('superimagen')/'sargazo'/'fajardo_culebra'/'S2'/'diario'/period)
            for name in names:
                (self.storage/folder).mkdir(parents=True, exist_ok=True)
                write_cog(self.storage/folder/(name+'.tif'), [self.values], GRID)
            if kind == 'mensual':
                write_cog(self.storage/folder/'n_observaciones.tif', [np.full((600, 600), 3, np.int16)], GRID,
                          data_type=gdal.GDT_Int16, nodata=0)
            else:
                write_cog(self.storage/folder/'escena_origen.tif', [self.checkerboard], GRID,
                          data_type=gdal.GDT_Int32, nodata=0)
            self.cat.record_composite(kind, method, AOI, 'fajardo_culebra', 'S2', period, str(folder), 'firma', 1,
                                      [product], {})

    def tearDown(self):
        self.cat.db.close()
        self.temp.cleanup()

    def test_month_in_web_mercator_with_exact_values(self):
        manifest = export(self.cat, AOI, self.out)
        self.assertEqual((manifest['mes'], manifest['version']), ('2026-09', 2))
        kinds = {(l['tipo'], l['variable']) for l in manifest['capas']}
        self.assertEqual(kinds, {('mensual', 'chl_oc3'), ('mensual', 'n_observaciones'),
                                 ('sargazo_diario', 'fai'), ('sargazo_diario', 'escena_origen')})
        chl = next(l for l in manifest['capas'] if l['variable'] == 'chl_oc3')
        self.assertEqual(chl['ruta'], '2026-09/fajardo_culebra/S2/mensual/chl_oc3.tif')
        web = gdal.Open(str(self.out/'historial'/chl['ruta']))
        self.assertEqual(web.GetMetadata('IMAGE_STRUCTURE')['LAYOUT'], 'COG')
        self.assertGreater(web.GetRasterBand(1).GetOverviewCount(), 0)
        values = web.ReadAsArray(); valid = values[np.isfinite(values)]
        self.assertTrue(np.isin(valid, self.values[np.isfinite(self.values)]).all())   # NEAREST: valor real de OCEANOS
        origin = gdal.Open(str(self.out/'historial'/next(l['ruta'] for l in manifest['capas'] if l['variable'] == 'escena_origen'))).ReadAsArray()
        self.assertEqual(set(np.unique(origin[origin != 0]).tolist()), {7, 9})

    def test_units_come_from_member_scene_files(self):
        manifest = export(self.cat, AOI, self.out)
        units = {(l['tipo'], l['variable']): l['unidades'] for l in manifest['capas']}
        self.assertEqual(units, {('mensual', 'chl_oc3'): 'mg m-3', ('mensual', 'n_observaciones'): '',
                                 ('sargazo_diario', 'fai'): 'adim', ('sargazo_diario', 'escena_origen'): ''})

    def test_units_fall_back_to_composite_metadata(self):
        (self.storage/'superimagen'/'escenas'/'fajardo_culebra'/'S2'/'2026-09-20_T20QKF'/'chl_oc3.tif').unlink()
        mensual = self.storage/'superimagen'/'calidad_agua'/'fajardo_culebra'/'S2'/'mensual'/'2026-09'/'media_ponderada'
        write_cog(mensual/'chl_oc3.tif', [self.values], GRID, metadata={'unidades': 'propia'})
        manifest = export(self.cat, AOI, self.out)
        self.assertEqual(next(l for l in manifest['capas'] if l['variable'] == 'chl_oc3')['unidades'], 'propia')

    def test_layer_summaries_and_days(self):
        manifest = export(self.cat, AOI, self.out)
        chl = next(l for l in manifest['capas'] if l['variable'] == 'chl_oc3')
        valid = self.values[np.isfinite(self.values)]
        self.assertAlmostEqual(chl['resumen']['mediana'], float(np.median(valid)), 5)
        self.assertAlmostEqual(chl['resumen']['p90'], float(np.percentile(valid, 90)), 5)
        self.assertEqual(chl['resumen']['n_validos'], 500*600)
        self.assertIsNone(next(l for l in manifest['capas'] if l['variable'] == 'n_observaciones')['resumen'])
        self.assertEqual(manifest['dias'], {'fajardo_culebra/S2': ['2026-09-20']})
        json.loads((self.out/'historial'/'2026-09'/'manifiesto.json').read_text())

    def test_all_nan_and_negative_summaries(self):
        empty, negative = Path(self.temp.name)/'vacio.tif', Path(self.temp.name)/'neg.tif'
        write_cog(empty, [np.full((600, 600), np.nan, np.float32)], GRID)
        data = np.full((600, 600), np.nan, np.float32); data[0, :3] = [-0.02, -0.01, 0.03]
        write_cog(negative, [data], GRID)
        self.assertIsNone(summary(empty))
        self.assertAlmostEqual(summary(negative)['mediana'], -0.01, 6)

    def test_discrete_rule_and_overviews_do_not_invent_values(self):
        folder = self.storage/'superimagen'/'sargazo'/'fajardo_culebra'/'S2'/'diario'/'2026-09-20'
        self.assertTrue(discrete(folder/'escena_origen.tif'))
        mensual = self.storage/'superimagen'/'calidad_agua'/'fajardo_culebra'/'S2'/'mensual'/'2026-09'/'media_ponderada'
        self.assertTrue(discrete(mensual/'n_observaciones.tif'))
        self.assertFalse(discrete(mensual/'chl_oc3.tif'))
        int16 = Path(self.temp.name)/'x.tif'
        write_cog(int16, [np.full((600, 600), 3, np.int16)], GRID, data_type=gdal.GDT_Int16, nodata=0)
        self.assertTrue(discrete(int16))
        counts = Path(self.temp.name)/'fecha_origen.tif'
        write_cog(counts, [self.values], GRID)
        self.assertTrue(discrete(counts))      # por nombre, aunque sea Float32
        manifest = export(self.cat, AOI, self.out)
        web = gdal.Open(str(self.out/'historial'/next(l['ruta'] for l in manifest['capas'] if l['variable'] == 'escena_origen')))
        band = web.GetRasterBand(1)
        self.assertGreater(band.GetOverviewCount(), 0)
        for index in range(band.GetOverviewCount()):
            self.assertTrue(set(np.unique(band.GetOverview(index).ReadAsArray()).tolist()) - {0} <= {7, 9})   # nunca 8 (0 = sin dato)

    def test_never_writes_into_storage(self):
        before = sorted(p for p in Path(self.storage).rglob('*'))
        export(self.cat, AOI, self.out)
        self.assertEqual(sorted(p for p in Path(self.storage).rglob('*') if 'catalog' not in p.parts),
                         [p for p in before if 'catalog' not in p.parts])

    def test_exporta_al_historial_sin_borrar_otros(self):
        otro = self.out/'historial'/'2025-12'
        otro.mkdir(parents=True)
        (otro/'manifiesto.json').write_text(json.dumps({'version': 2, 'mes': '2025-12', 'capas': [
            {'sensor': 'Landsat', 'tipo': 'mensual'}, {'sensor': 'S2', 'tipo': 'mensual'}]}))
        export(self.cat, AOI, self.out)
        self.assertEqual(sorted(p.name for p in (self.out/'historial').iterdir()), ['2025-12', '2026-09', 'meses.json'])
        indice = json.loads((self.out/'historial'/'meses.json').read_text())
        self.assertEqual(indice, {'version': 1, 'meses': [{'mes': '2026-09', 'sensores': ['S2']},
                                                           {'mes': '2025-12', 'sensores': ['S2', 'Landsat']}]})

    def test_reexportar_reemplaza_solo_ese_mes(self):
        export(self.cat, AOI, self.out)
        (self.out/'historial'/'2026-09'/'viejo.txt').write_text('de la exportación anterior')
        export(self.cat, AOI, self.out)
        self.assertFalse((self.out/'historial'/'2026-09'/'viejo.txt').exists())
        indice = json.loads((self.out/'historial'/'meses.json').read_text())
        self.assertEqual([m['mes'] for m in indice['meses']], ['2026-09'])

    def test_rutas_relativas_al_arbol(self):
        manifest = export(self.cat, AOI, self.out)
        self.assertTrue(all(l['ruta'].startswith('2026-09/') for l in manifest['capas']))
        self.assertTrue(all((self.out/'historial'/l['ruta']).is_file() for l in manifest['capas']))
        self.assertEqual(json.loads((self.out/'historial'/'2026-09'/'manifiesto.json').read_text())['capas'], manifest['capas'])

    def test_export_no_escribe_ultimo(self):
        export(self.cat, AOI, self.out)
        self.assertFalse((self.out/'ultimo.json').exists())
        self.assertFalse((self.out/'publico').exists())

    def test_salida_overlapping_storage_raises_before_touching_anything(self):
        parent = self.storage.parent
        for salida in (self.storage, parent, self.storage/'superimagen', self.storage/'web'):
            before = sorted(p for p in parent.rglob('*'))
            with self.assertRaises(ValueError):
                export(self.cat, AOI, salida)
            self.assertEqual(sorted(p for p in parent.rglob('*')), before)

    def test_unserializable_manifest_fails_before_the_swap(self):
        export(self.cat, AOI, self.out)
        mes = self.out/'historial'/'2026-09'
        antes = (mes/'manifiesto.json').read_text()
        (mes/'marca.txt').write_text('mes anterior intacto')
        with mock.patch('exportador.exportar.stamp', return_value=float('nan')):
            with self.assertRaises(ValueError):
                export(self.cat, AOI, self.out)
        self.assertEqual((mes/'manifiesto.json').read_text(), antes)
        self.assertEqual((mes/'marca.txt').read_text(), 'mes anterior intacto')
        self.assertFalse((self.out/'historial'/'2026-09.parcial').exists())

    def test_manifests_are_written_through_temp_files(self):
        export(self.cat, AOI, self.out)
        self.assertEqual(sorted(p.name for p in (self.out/'historial').iterdir()), ['2026-09', 'meses.json'])
        self.assertFalse(list(self.out.rglob('*.tmp')))

    def test_no_month_or_layers_raise(self):
        with self.assertRaises(ValueError):
            export(self.cat, AOI, self.out, month='2020-01')

    def test_superimage_month_and_dates_are_published_as_fusion(self):
        # Fusión de OCEANOS (fase 2): compuesto mensual y fusión «a la fecha», con sensor y fecha de origen.
        origin = np.where(np.isfinite(self.values), 1, 0).astype(np.uint8)
        for kind, period, method in (('mensual', '2026-09', 'media_ponderada'), ('a_la_fecha', '2026-09-21', 'mas_reciente')):
            folder = Path('superimagen')/'calidad_agua'/'fajardo_culebra'/'Fusion'/kind/period/method
            (self.storage/folder).mkdir(parents=True)
            for name in ('TUR_Nechad2009', 'chl_oc', 'Rrs_490'):
                write_cog(self.storage/folder/(name+'.tif'), [self.values], GRID, metadata={'unidades': 'FNU'})
            write_cog(self.storage/folder/'sensor_origen.tif', [origin], GRID, data_type=gdal.GDT_Byte, nodata=0)
            write_cog(self.storage/folder/'fecha_origen.tif', [np.where(origin > 0, 20260920, 0).astype(np.int32)], GRID,
                      data_type=gdal.GDT_Int32, nodata=0)
            self.cat.record_composite(kind, method, AOI, 'fajardo_culebra', 'Fusion', period, str(folder), 'f', 1, [], {})
        manifest = export(self.cat, AOI, self.out)
        fused = {(l['tipo'], l['periodo'], l['variable']) for l in manifest['capas'] if l['sensor'] == 'Fusion'}
        self.assertEqual(fused, {(tipo, periodo, v) for tipo, periodo in (('mensual', '2026-09'), ('escena_diaria', '2026-09-21'))
                                 for v in ('TUR_Nechad2009', 'chl_oc', 'sensor_origen', 'fecha_origen')})
        self.assertEqual(manifest['dias']['fajardo_culebra/Fusion'], ['2026-09-21'])
        day = next(l for l in manifest['capas'] if l['sensor'] == 'Fusion' and l['tipo'] == 'escena_diaria'
                   and l['variable'] == 'fecha_origen')
        self.assertEqual(day['ruta'], '2026-09/fajardo_culebra/Fusion/escena_diaria/2026-09-21/fecha_origen.tif')
        dates = gdal.Open(str(self.out/'historial'/day['ruta'])).ReadAsArray()
        self.assertEqual(set(np.unique(dates).tolist()), {0, 20260920})   # entera y exacta

    def test_landsat_oc2_is_published(self):
        from oceanos.web import selected
        from exportador.capas import VARIABLES
        self.assertTrue(selected('chl_oc2f', VARIABLES))


if __name__ == '__main__':
    unittest.main()
