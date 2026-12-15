"""Publicar: el mes público es una copia (enlaces duros) de un mes del historial, con su ultimo.json."""
import json
import os
import tempfile
import unittest
from pathlib import Path
from exportador.publicar import publicar


def mes_en_historial(salida, mes, extra=''):
    carpeta = Path(salida)/'historial'/mes
    (carpeta/'z'/'S2'/'mensual').mkdir(parents=True)
    (carpeta/'z'/'S2'/'mensual'/'chl.tif').write_bytes(b'cog '+mes.encode())
    (carpeta/'vistas').mkdir()
    (carpeta/'vistas'/'chl.webp').write_bytes(b'webp')
    (carpeta/'manifiesto.json').write_text(json.dumps({'version': 2, 'mes': mes, 'extra': extra,
                                                      'capas': [{'ruta': f'{mes}/z/S2/mensual/chl.tif'}]}))


class PublicarTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.salida = Path(self.temp.name)
        mes_en_historial(self.salida, '2025-12')
        mes_en_historial(self.salida, '2026-01')

    def tearDown(self):
        self.temp.cleanup()

    def test_publicar_crea_arbol_publico(self):
        self.assertEqual(publicar(self.salida, '2026-01'), {'mes': '2026-01', 'anterior': None})
        publico = self.salida/'publico'
        self.assertEqual(json.loads((publico/'ultimo.json').read_text())['mes'], '2026-01')
        origen = self.salida/'historial'/'2026-01'/'z'/'S2'/'mensual'/'chl.tif'
        copia = publico/'2026-01'/'z'/'S2'/'mensual'/'chl.tif'
        self.assertEqual(os.stat(copia).st_ino, os.stat(origen).st_ino)        # enlace duro: no ocupa disco
        self.assertTrue((publico/'2026-01'/'vistas'/'chl.webp').is_file())
        self.assertEqual(sorted(p.name for p in publico.iterdir()), ['2026-01', 'ultimo.json'])

    def test_publicar_reemplaza_el_anterior(self):
        publicar(self.salida, '2025-12')
        self.assertEqual(publicar(self.salida, '2026-01'), {'mes': '2026-01', 'anterior': '2025-12'})
        self.assertEqual(sorted(p.name for p in (self.salida/'publico').iterdir()), ['2026-01', 'ultimo.json'])
        self.assertTrue((self.salida/'historial'/'2025-12'/'z'/'S2'/'mensual'/'chl.tif').is_file())   # el historial no se toca

    def test_publicar_mes_inexistente(self):
        publicar(self.salida, '2026-01')
        antes = sorted(str(p) for p in (self.salida/'publico').rglob('*'))
        with self.assertRaises(ValueError):
            publicar(self.salida, '2024-01')
        self.assertEqual(sorted(str(p) for p in (self.salida/'publico').rglob('*')), antes)

    def test_publicar_mismo_mes_no_cambia(self):
        publicar(self.salida, '2026-01')
        ultimo = self.salida/'publico'/'ultimo.json'
        antes = ultimo.stat().st_mtime_ns
        self.assertEqual(publicar(self.salida, '2026-01'), {'mes': '2026-01', 'anterior': '2026-01'})
        self.assertEqual(ultimo.stat().st_mtime_ns, antes)

    def test_republicar_un_mes_reexportado_lo_actualiza(self):
        publicar(self.salida, '2026-01')
        import shutil
        shutil.rmtree(self.salida/'historial'/'2026-01')
        mes_en_historial(self.salida, '2026-01', extra='nuevo')
        publicar(self.salida, '2026-01')
        self.assertEqual(json.loads((self.salida/'publico'/'ultimo.json').read_text())['extra'], 'nuevo')
        origen = self.salida/'historial'/'2026-01'/'z'/'S2'/'mensual'/'chl.tif'
        self.assertEqual(os.stat(self.salida/'publico'/'2026-01'/'z'/'S2'/'mensual'/'chl.tif').st_ino, os.stat(origen).st_ino)


if __name__ == '__main__':
    unittest.main()
