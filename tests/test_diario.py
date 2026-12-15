"""Escenas diarias de calidad de agua: enmascaradas, unidas por día y exportadas como COG web."""
import tempfile
from pathlib import Path
import numpy as np
from osgeo import gdal
from oceanos import componer
from oceanos.catalog import Catalog
import sin_red
from test_superimagen import SHAPE, ZONE, StorageCase, config_for, full
from exportador.catalogo import abrir_catalogo
from exportador.diario import daily_scenes
from exportador.exportar import export

setUpModule, tearDownModule = sin_red.setUpModule, sin_red.tearDownModule


class DailyTests(StorageCase):
    def setUp(self):
        super().setUp()
        web = tempfile.TemporaryDirectory()      # fuera del storage: export lo exige
        self.addCleanup(web.cleanup)
        self.out = Path(web.name)/'web'
        self.config = config_for('2025-12-01', '2026-01-01')
        half = full(0.001); half[:, 3:] = np.nan
        cirrus = np.zeros(SHAPE, bool); cirrus[0, 0] = True
        self.product('19QGV', '2025-12-16', {'chl_oc3': full(10.0), 'Rrs_665': full(1.0)}, half, flags={1: cirrus})
        self.product('19QFV', '2025-12-16', {'chl_oc3': full(20.0)}, 0.003)
        search = self.cat.search_start('CDSE', self.config, 1); self.cat.search_finish(search, 'OK', {'count': 0})
        componer.update(self.cat, self.config, [ZONE], today='2026-01-05')

    def test_daily_scene_is_masked_merged_and_exported(self):
        manifest = export(self.cat, 'water2coast_v1', self.out, configs=[self.config])
        daily = [l for l in manifest['capas'] if l['tipo'] == 'escena_diaria']
        self.assertEqual({(l['periodo'], l['variable']) for l in daily}, {('2025-12-16', 'chl_oc3')})
        layer = daily[0]
        self.assertEqual(layer['ruta'], f'2025-12/{ZONE}/S2/escena_diaria/2025-12-16/chl_oc3.tif')
        self.assertEqual(layer['n_escenas'], 2)
        values = gdal.Open(str(self.out/'historial'/layer['ruta'])).ReadAsArray()
        self.assertEqual(set(np.unique(values[np.isfinite(values)]).tolist()), {10.0, 20.0})
        self.assertFalse((self.out/'.trabajo').exists())

    def test_units_come_from_the_day_scenes(self):
        for path in self.storage.glob('superimagen/escenas/*/S2/*/chl_oc3.tif'):    # solo las escenas llevan `unidades`
            ds = gdal.OpenEx(str(path), gdal.OF_UPDATE, open_options=['IGNORE_COG_LAYOUT_BREAK=YES'])
            ds.SetMetadataItem('unidades', 'mg m-3'); ds = None
        manifest = export(self.cat, 'water2coast_v1', self.out, configs=[self.config])
        chl = {l['tipo']: l['unidades'] for l in manifest['capas'] if l['variable'] == 'chl_oc3'}
        self.assertEqual(chl, {'escena_diaria': 'mg m-3', 'mensual': 'mg m-3'})

    def test_export_through_read_only_catalog_leaves_storage_identical(self):
        def snapshot():
            return sorted((str(p.relative_to(self.storage)), p.stat().st_size, p.stat().st_mtime_ns)
                          for p in self.storage.rglob('*'))
        self.cat.db.close()
        before = snapshot()
        catalog = abrir_catalogo(self.storage)
        try:
            manifest = export(catalog, 'water2coast_v1', self.out/'ro', configs=[self.config])
        finally:
            catalog.db.close()
        self.assertTrue(manifest['capas'])
        self.assertEqual(snapshot(), before)       # incluye catalog/: ni WAL, ni -shm, ni migración
        self.cat = Catalog(self.storage)           # para el tearDown

    def test_utm_daily_array_cirrus_pixel_and_no_zeros(self):
        trabajo = Path(self.temp.name)/'trabajo'
        (zone, sensor, day, folder, escenas), = daily_scenes(self.cat, self.config, '2025-12', trabajo)
        values = gdal.Open(str(folder/'chl_oc3.tif')).ReadAsArray()
        self.assertEqual(values[0, 0], 20.0)       # cirros en 19QGV: gana 19QFV
        self.assertFalse((values == 0).any())      # NaN donde no hay dato, nunca 0

    def test_day_without_valid_pixel_has_no_layer_but_keeps_its_date(self):
        self.product('19QGV', '2025-12-20', {'chl_oc3': full(5.0)}, 0.05)       # glint sobre discard_above en todo
        componer.update(self.cat, self.config, [ZONE], today='2026-01-06')
        manifest = export(self.cat, 'water2coast_v1', self.out, configs=[self.config])
        self.assertEqual({l['periodo'] for l in manifest['capas'] if l['tipo'] == 'escena_diaria'}, {'2025-12-16'})
        self.assertFalse((self.out/'historial'/'2025-12'/ZONE/'S2'/'escena_diaria'/'2025-12-20').exists())
        self.assertEqual(manifest['dias'][f'{ZONE}/S2'], ['2025-12-16', '2025-12-20'])
        self.assertTrue(all(l['resumen'] for l in manifest['capas'] if l['tipo'] == 'escena_diaria'))

    def test_missing_rrs_files_are_not_read(self):
        for path in self.storage.rglob('Rrs_*.tif'): path.unlink()       # como la copia local
        export(self.cat, 'water2coast_v1', self.out, configs=[self.config])   # no lanza

    def test_without_configs_there_are_no_daily_layers(self):
        manifest = export(self.cat, 'water2coast_v1', self.out)
        self.assertFalse([l for l in manifest['capas'] if l['tipo'] == 'escena_diaria'])

    def test_sensor_filter_skips_other_sensors(self):
        with self.assertRaises(ValueError):     # sin capas: ni mensuales ni diarias de OLCI
            export(self.cat, 'water2coast_v1', self.out, configs=[self.config], sensors=['OLCI'])
        self.assertFalse((self.out/'.trabajo').exists())
