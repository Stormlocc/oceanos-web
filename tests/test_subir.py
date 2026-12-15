"""Subida al bucket: historial y mes público, manifiestos al final, copia pública dentro de S3 (sin red)."""
import json
import tempfile
import unittest
from unittest import mock
from pathlib import Path
import sin_red
from exportador.publicar import publicar
from exportador.subir import upload_web

setUpModule, tearDownModule = sin_red.setUpModule, sin_red.tearDownModule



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

    def copy_object(self, Bucket, Key, CopySource, MetadataDirective='COPY'):
        assert CopySource['Bucket'] == Bucket and MetadataDirective == 'COPY'
        self.log.append(('copy', Key))
        self.objects[Key] = self.objects[CopySource['Key']]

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


def escribir_mes(salida, mes, tam=100):
    """historial/<mes>/ con un COG y una vista, su manifiesto, y meses.json al día."""
    historial = Path(salida)/'historial'
    cog, vista = f'{mes}/z/S2/mensual/chl.tif', f'{mes}/vistas/z/S2/mensual/chl.webp'
    for ruta in (cog, vista):
        (historial/ruta).parent.mkdir(parents=True, exist_ok=True)
        (historial/ruta).write_bytes(b'x'*tam)
    (historial/mes/'manifiesto.json').write_text(json.dumps({'version': 2, 'mes': mes, 'capas': [{'ruta': cog, 'sensor': 'S2'}],
                                                            'vistas': [{'ruta': vista}]}))
    meses = sorted({p.name for p in historial.iterdir() if p.is_dir()}, reverse=True)
    (historial/'meses.json').write_text(json.dumps({'version': 1, 'meses': [{'mes': m, 'sensores': ['S2']} for m in meses]}))
    return cog, vista


class SubirTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.out = Path(self.tmp.name)
        self.dic = escribir_mes(self.out, '2025-12')
        self.ene = escribir_mes(self.out, '2026-01')
        publicar(self.out, '2026-01')

    def test_orden_seguro(self):
        s3 = FakeS3({'datos/2026-09/viejo.tif': 5, 'datos/ultimo.json': 3})
        result = upload_web(self.out, 'oceanos-web', s3)
        claves = [k for op, k in s3.log if op != 'delete']
        self.assertEqual(claves[-1], 'datos/publico/ultimo.json')
        self.assertEqual(claves[-4:-1], ['datos/historial/meses.json', 'datos/publico/'+self.ene[0], 'datos/publico/'+self.ene[1]])
        manifiestos = [i for i, k in enumerate(claves) if k.endswith('manifiesto.json')]
        cogs = [i for i, k in enumerate(claves) if k.startswith('datos/historial/') and not k.endswith('.json')]
        self.assertEqual(len(cogs), 4)
        self.assertLess(max(cogs), min(manifiestos))
        self.assertLess(max(manifiestos), claves.index('datos/historial/meses.json'))
        self.assertEqual([k for op, k in s3.log if op == 'delete'], ['datos/2026-09/viejo.tif', 'datos/ultimo.json'])
        self.assertEqual(s3.log[-1][0], 'delete')                       # el borrado va al final
        self.assertEqual(result['borrados'], 2)

    def test_cabeceras(self):
        s3 = FakeS3()
        upload_web(self.out, 'oceanos-web', s3)
        for clave in ('datos/publico/ultimo.json', 'datos/historial/meses.json', 'datos/historial/2026-01/manifiesto.json'):
            self.assertEqual(s3.extra[clave]['CacheControl'], 'public, max-age=300')
            self.assertEqual(s3.extra[clave]['ContentType'], 'application/json; charset=utf-8')
        self.assertEqual(s3.extra['datos/historial/'+self.ene[0]]['ContentType'], 'image/tiff')
        self.assertEqual(s3.extra['datos/historial/'+self.ene[0]]['CacheControl'], 'public, max-age=31536000, immutable')
        self.assertEqual(s3.extra['datos/historial/'+self.ene[1]]['ContentType'], 'image/webp')

    def test_publico_por_copia(self):
        s3 = FakeS3()
        result = upload_web(self.out, 'oceanos-web', s3)
        publicos = [(op, k) for op, k in s3.log if k.startswith('datos/publico/') and k != 'datos/publico/ultimo.json']
        self.assertEqual(publicos, [('copy', 'datos/publico/'+self.ene[0]), ('copy', 'datos/publico/'+self.ene[1])])
        self.assertEqual(result['copiados'], 2)
        self.assertEqual(result['bytes'], 4*100 + sum((self.out/'historial'/m/'manifiesto.json').stat().st_size
                                                      for m in ('2025-12', '2026-01'))
                         + (self.out/'historial'/'meses.json').stat().st_size + (self.out/'publico'/'ultimo.json').stat().st_size)

    def test_lo_que_ya_esta_no_se_repite(self):
        s3 = FakeS3()
        upload_web(self.out, 'oceanos-web', s3)
        s3.log.clear()
        result = upload_web(self.out, 'oceanos-web', s3)
        self.assertEqual(sorted(k for _, k in s3.log), sorted(['datos/historial/2025-12/manifiesto.json', 'datos/historial/2026-01/manifiesto.json',
                                                               'datos/historial/meses.json', 'datos/publico/ultimo.json']))
        self.assertEqual((result['omitidos'], result['copiados'], result['borrados']), (6, 0, 0))

    def test_tamano_distinto_se_vuelve_a_subir(self):
        s3 = FakeS3({'datos/historial/'+self.ene[0]: 7})
        upload_web(self.out, 'oceanos-web', s3)
        self.assertEqual(s3.objects['datos/historial/'+self.ene[0]], 100)

    def test_borra_mes_publico_anterior(self):
        s3 = FakeS3({'datos/publico/'+self.dic[0]: 100, 'datos/historial/'+self.dic[0]: 100})
        upload_web(self.out, 'oceanos-web', s3)
        self.assertNotIn('datos/publico/'+self.dic[0], s3.objects)
        self.assertIn('datos/historial/'+self.dic[0], s3.objects)

    def test_falta_un_archivo_aborta(self):
        (self.out/'historial'/self.dic[1]).unlink()
        s3 = FakeS3({'datos/viejo.tif': 1})
        s3.list_objects_v2 = mock.Mock(side_effect=AssertionError('no debe listar'))
        with self.assertRaises(ValueError) as ctx:
            upload_web(self.out, 'oceanos-web', s3)
        self.assertIn('2025-12', str(ctx.exception))
        self.assertEqual(s3.log, [])

    def test_manifiesto_invalido_aborta(self):
        for manifest in ({'version': 1, 'capas': [{'ruta': self.ene[0]}]}, {'version': 2}, {'version': 2, 'capas': []}):
            (self.out/'historial'/'2026-01'/'manifiesto.json').write_text(json.dumps(manifest))
            s3 = FakeS3()
            with self.assertRaises(ValueError):
                upload_web(self.out, 'oceanos-web', s3)
            self.assertEqual(s3.log, [])

    def test_sin_mes_publico_aborta(self):
        import shutil
        shutil.rmtree(self.out/'publico')
        s3 = FakeS3()
        with self.assertRaises(ValueError) as ctx:
            upload_web(self.out, 'oceanos-web', s3)
        self.assertIn('publicar', str(ctx.exception))
        self.assertEqual(s3.log, [])

    def test_mes_publico_reexportado_sin_publicar_aborta(self):
        manifiesto = self.out/'historial'/'2026-01'/'manifiesto.json'
        datos = json.loads(manifiesto.read_text()); datos['generado_utc'] = 'otra exportación'
        manifiesto.write_text(json.dumps(datos))
        s3 = FakeS3()
        with self.assertRaises(ValueError) as ctx:
            upload_web(self.out, 'oceanos-web', s3)
        self.assertIn('publicar', str(ctx.exception))
        self.assertEqual(s3.log, [])

    def test_sin_historial_aborta(self):
        vieja = Path(self.tmp.name)/'vieja'
        (vieja/'2026-01').mkdir(parents=True)
        (vieja/'ultimo.json').write_text(json.dumps({'version': 2, 'capas': [{'ruta': '2026-01/x.tif'}]}))
        s3 = FakeS3()
        with self.assertRaises(ValueError) as ctx:
            upload_web(vieja, 'oceanos-web', s3)
        self.assertIn('historial', str(ctx.exception))
        self.assertEqual(s3.log, [])

    def test_subida_fallida_no_escribe_manifiestos_ni_borra(self):
        s3 = FakeS3({'datos/2026-08/viejo.tif': 5})
        s3.upload_file = mock.Mock(side_effect=OSError('se cayó la red'))
        with self.assertRaises(OSError):
            upload_web(self.out, 'oceanos-web', s3)
        self.assertEqual(s3.log, [])
        self.assertEqual(s3.objects, {'datos/2026-08/viejo.tif': 5})

    def test_paginacion_y_lotes_de_borrado(self):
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
        self.assertFalse(any(k.startswith('datos/2026-08/') for k in s3.objects))

    def test_prefijo_deja_lo_demas(self):
        s3 = FakeS3({'otro/archivo.txt': 1, 'sitio/index.html': 1})
        upload_web(self.out, 'oceanos-web', s3)
        self.assertIn('otro/archivo.txt', s3.objects)
        self.assertIn('sitio/index.html', s3.objects)

    def test_errores_de_borrado_al_final(self):
        old = {f'datos/2026-08/{i:04d}.tif': 1 for i in range(1500)}
        s3 = FakeS3(old)
        s3.delete_errors['datos/2026-08/0003.tif'] = 'AccessDenied'
        with self.assertRaises(RuntimeError) as ctx:
            upload_web(self.out, 'oceanos-web', s3)
        self.assertIn('datos/2026-08/0003.tif', str(ctx.exception))
        self.assertIn('AccessDenied', str(ctx.exception))
        self.assertIn(('put', 'datos/publico/ultimo.json'), s3.log)
        self.assertNotIn('datos/2026-08/1499.tif', s3.objects)


if __name__ == '__main__':
    unittest.main()
