"""Línea de comandos: abre el catálogo en solo lectura y convierte los errores esperados en mensaje y código 1."""
import contextlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest import mock
import sin_red
from oceanos.catalog import Catalog
from exportador.__main__ import main

setUpModule, tearDownModule = sin_red.setUpModule, sin_red.tearDownModule


class MainTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def run_main(self, *argv):
        error = io.StringIO()
        with contextlib.redirect_stderr(error):
            return main(list(argv)), error.getvalue()

    def test_export_with_missing_catalog_fails_without_creating_anything(self):
        code, message = self.run_main('exportar', '--storage', str(self.root/'storage'), '--salida', str(self.root/'web'))
        self.assertEqual(code, 1)
        self.assertIn('catálogo', message)
        self.assertEqual(list(self.root.iterdir()), [])

    def test_export_with_salida_inside_storage_fails_without_creating_it(self):
        Catalog(self.root/'storage').db.close()
        code, message = self.run_main('exportar', '--storage', str(self.root/'storage'),
                                      '--salida', str(self.root/'storage'/'web'))
        self.assertEqual(code, 1)
        self.assertIn('--salida', message)
        self.assertFalse((self.root/'storage'/'web').exists())

    def test_publicar_mes_que_no_existe_es_mensaje_y_codigo_1(self):
        code, message = self.run_main('publicar', '--salida', str(self.root/'web'), '--mes', '2026-01')
        self.assertEqual(code, 1)
        self.assertIn('exporte primero', message)
        self.assertFalse((self.root/'web'/'publico').exists())

    def test_publicar_e_imprime_el_mes(self):
        from test_publicar import mes_en_historial
        mes_en_historial(self.root/'web', '2026-01')
        salida = io.StringIO()
        with contextlib.redirect_stdout(salida):
            code, _ = self.run_main('publicar', '--salida', str(self.root/'web'), '--mes', '2026-01')
        self.assertEqual(code, 0)
        self.assertIn('Mes público: 2026-01', salida.getvalue())

    def upload_failing_with(self, error):
        (self.root/'web').mkdir(exist_ok=True)
        with mock.patch('exportador.__main__.upload_web', side_effect=error), mock.patch('oceanos.subir.s3_client'):
            return self.run_main('subir', '--salida', str(self.root/'web'))

    def test_upload_runtime_error_is_a_message_and_code_1(self):
        code, message = self.upload_failing_with(RuntimeError('No se pudieron borrar 3 objetos'))
        self.assertEqual(code, 1)
        self.assertIn('No se pudieron borrar 3 objetos', message)

    def test_upload_aws_errors_are_a_message_and_code_1(self):
        from botocore.exceptions import ClientError, EndpointConnectionError
        client = ClientError({'Error': {'Code': 'AccessDenied', 'Message': 'sin permiso'}}, 'PutObject')
        for error in (client, EndpointConnectionError(endpoint_url='https://s3.invalido')):
            code, message = self.upload_failing_with(error)
            self.assertEqual(code, 1)
            self.assertIn('AWS', message)

    def test_unexpected_errors_still_propagate(self):
        with self.assertRaises(KeyError):
            self.upload_failing_with(KeyError('bug'))
