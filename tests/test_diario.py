"""Escenas diarias de calidad de agua: enmascaradas, unidas por día y exportadas como COG web."""
from pathlib import Path
import numpy as np
from osgeo import gdal
from oceanos import componer
import sin_red
from test_superimagen import SHAPE, ZONE, StorageCase, config_for, full
from exportador.exportar import export

setUpModule, tearDownModule = sin_red.setUpModule, sin_red.tearDownModule


class DailyTests(StorageCase):
    def setUp(self):
        super().setUp()
        self.out = Path(self.temp.name)/'web'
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
        values = gdal.Open(str(self.out/layer['ruta'])).ReadAsArray()
        self.assertEqual(set(np.unique(values[np.isfinite(values)]).tolist()), {10.0, 20.0})
        self.assertFalse((self.out/'.trabajo').exists())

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
