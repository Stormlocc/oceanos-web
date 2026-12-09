"""Subida al bucket: COG inmutables, ultimo.json al final, borrado de lo viejo (sin red)."""
import json
import tempfile
import unittest
from unittest import mock
from pathlib import Path
import sin_red
from exportador.subir import upload_web

setUpModule, tearDownModule = sin_red.setUpModule, sin_red.tearDownModule

COG = '2026-09/z/S2/mensual/chl.tif'


class FakeS3:
    """Cliente S3 en memoria: registra (operación, clave) y los ExtraArgs de cada clave."""

    def __init__(self, objects=None, page=1000):
        self.objects = dict(objects or {})
        self.page = page
        self.log = []
        self.extra = {}
        self.delete_errors = {}

    def upload_file(self, path, bucket, key, ExtraArgs=None, Config=None):
        self.log.append(('put', key))
        self.extra[key] = ExtraArgs
        self.objects[key] = Path(path).stat().st_size

    def list_objects_v2(self, Bucket, Prefix, ContinuationToken=None):
        keys = sorted(k for k in self.objects if k.startswith(Prefix))
        start = int(ContinuationToken or 0)
        chunk = keys[start:start+self.page]
        reply = {'Contents': [{'Key': k, 'Size': self.objects[k]} for k in chunk]}
        if start+self.page < len(keys):
            reply.update(IsTruncated=True, NextContinuationToken=str(start+self.page))
        return reply

    def delete_objects(self, Bucket, Delete):
        errors = []
        for item in Delete['Objects']:
            key = item['Key']
            if key in self.delete_errors:
                errors.append({'Key': key, 'Code': self.delete_errors[key], 'Message': 'fallo'})
                continue
            self.log.append(('delete', key))
            self.objects.pop(key, None)
        return {'Errors': errors} if errors else {}


class SubirTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.out = Path(self.tmp.name)
        (self.out/COG).parent.mkdir(parents=True)
        (self.out/COG).write_bytes(b'x'*100)
        (self.out/'ultimo.json').write_text(json.dumps({'version': 2, 'capas': [{'ruta': COG}]}))

    def test_uploads_month_then_manifest_then_deletes_old(self):
        s3 = FakeS3({'datos/2026-08/viejo.tif': 5})
        result = upload_web(self.out, 'oceanos-web', s3)
        self.assertEqual(s3.log, [('put', 'datos/'+COG), ('put', 'datos/ultimo.json'),
                                  ('delete', 'datos/2026-08/viejo.tif')])
        self.assertEqual(s3.extra['datos/ultimo.json']['CacheControl'], 'public, max-age=300')
        self.assertEqual(s3.extra['datos/ultimo.json']['ContentType'], 'application/json; charset=utf-8')
        self.assertEqual(s3.extra['datos/'+COG]['ContentType'], 'image/tiff')
        self.assertEqual(s3.extra['datos/'+COG]['CacheControl'], 'public, max-age=31536000, immutable')
        self.assertEqual((result['subidos'], result['omitidos'], result['borrados']), (2, 0, 1))
        self.assertEqual(result['bytes'], 100+(self.out/'ultimo.json').stat().st_size)

    def test_same_size_cog_is_skipped(self):
        s3 = FakeS3()
        upload_web(self.out, 'oceanos-web', s3)
        s3.log.clear()
        result = upload_web(self.out, 'oceanos-web', s3)
        self.assertEqual((result['subidos'], result['omitidos'], result['borrados']), (1, 1, 0))
        self.assertEqual(s3.log, [('put', 'datos/ultimo.json')])

    def test_different_size_cog_is_reuploaded(self):
        s3 = FakeS3({'datos/'+COG: 7})
        result = upload_web(self.out, 'oceanos-web', s3)
        self.assertEqual(result['omitidos'], 0)
        self.assertEqual(s3.objects['datos/'+COG], 100)

    def test_missing_layer_aborts_before_upload(self):
        (self.out/COG).unlink()
        s3 = FakeS3({'datos/viejo.tif': 1})
        with self.assertRaises(ValueError):
            upload_web(self.out, 'oceanos-web', s3)
        self.assertEqual(s3.log, [])

    def test_wrong_version_or_empty_layers_abort_before_any_listing(self):
        for manifest in ({'version': 1, 'capas': [{'ruta': COG}]}, {'capas': [{'ruta': COG}]}, {'version': 2},
                         {'version': 2, 'capas': []}):
            (self.out/'ultimo.json').write_text(json.dumps(manifest))
            s3 = FakeS3({'datos/viejo.tif': 1})
            s3.list_objects_v2 = mock.Mock(side_effect=AssertionError('no debe listar'))
            with self.assertRaises(ValueError):
                upload_web(self.out, 'oceanos-web', s3)
            self.assertEqual(s3.log, [])

    def test_failed_cog_upload_puts_no_manifest_and_deletes_nothing(self):
        s3 = FakeS3({'datos/2026-08/viejo.tif': 5})
        s3.upload_file = mock.Mock(side_effect=OSError('se cayó la red'))
        with self.assertRaises(OSError):
            upload_web(self.out, 'oceanos-web', s3)
        self.assertEqual(s3.log, [])
        self.assertEqual(s3.objects, {'datos/2026-08/viejo.tif': 5})

    def test_missing_manifest_aborts(self):
        (self.out/'ultimo.json').unlink()
        s3 = FakeS3()
        with self.assertRaises(ValueError):
            upload_web(self.out, 'oceanos-web', s3)
        self.assertEqual(s3.log, [])

    def test_pagination_and_delete_batches(self):
        old = {f'datos/2026-08/{i:04d}.tif': 1 for i in range(2500)}
        s3 = FakeS3(old, page=1000)
        batches = []
        original = s3.delete_objects

        def counting(Bucket, Delete):
            batches.append(len(Delete['Objects']))
            return original(Bucket=Bucket, Delete=Delete)
        s3.delete_objects = counting
        result = upload_web(self.out, 'oceanos-web', s3)
        self.assertEqual(result['borrados'], 2500)
        self.assertEqual(batches, [1000, 1000, 500])
        self.assertEqual(sorted(s3.objects), ['datos/'+COG, 'datos/ultimo.json'])

    def test_prefix_leaves_other_objects_alone(self):
        s3 = FakeS3({'otro/archivo.txt': 1})
        upload_web(self.out, 'oceanos-web', s3)
        self.assertIn('otro/archivo.txt', s3.objects)

    def test_delete_errors_raise_after_all_batches(self):
        old = {f'datos/2026-08/{i:04d}.tif': 1 for i in range(1500)}
        s3 = FakeS3(old)
        s3.delete_errors['datos/2026-08/0003.tif'] = 'AccessDenied'
        with self.assertRaises(RuntimeError) as ctx:
            upload_web(self.out, 'oceanos-web', s3)
        self.assertIn('datos/2026-08/0003.tif', str(ctx.exception))
        self.assertIn('AccessDenied', str(ctx.exception))
        self.assertIn(('put', 'datos/ultimo.json'), s3.log)
        self.assertNotIn('datos/2026-08/1499.tif', s3.objects)
