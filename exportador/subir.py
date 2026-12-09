"""Subida de la carpeta web al bucket: COG inmutables, ultimo.json al final y borrado de lo viejo."""
import json
from pathlib import Path

COG_ARGS = {'ContentType': 'image/tiff', 'CacheControl': 'public, max-age=31536000, immutable'}
VISTA_ARGS = {'ContentType': 'image/webp', 'CacheControl': 'public, max-age=31536000, immutable'}
MANIFEST_ARGS = {'ContentType': 'application/json; charset=utf-8', 'CacheControl': 'public, max-age=300'}
DELETE_BATCH = 1000


def read_routes(salida):
    """Rutas de las capas y las vistas del manifiesto; ValueError si falta ultimo.json, no es versión 2, no trae capas o falta un archivo."""
    manifest = Path(salida)/'ultimo.json'
    if not manifest.is_file():
        raise ValueError(f'No existe {manifest}: corre primero `python -m exportador exportar`')
    data = json.loads(manifest.read_text())
    if data.get('version') != 2 or not data.get('capas'):
        raise ValueError(f'{manifest} no es un manifiesto versión 2 con capas: vuelva a correr `python -m exportador exportar`')
    routes = sorted({layer['ruta'] for layer in data['capas']} | {v['ruta'] for v in data.get('vistas', [])})
    missing = [r for r in routes if not (Path(salida)/r).is_file()]
    if missing:
        raise ValueError(f'Faltan {len(missing)} archivos del manifiesto en {salida}, p. ej. {missing[0]}')
    return routes


def remote_sizes(client, bucket, prefix):
    """{clave: tamaño} de los objetos bajo el prefijo, recorriendo todas las páginas."""
    sizes, token = {}, None
    while True:
        args = {'Bucket': bucket, 'Prefix': prefix}
        if token:
            args['ContinuationToken'] = token
        reply = client.list_objects_v2(**args)
        sizes.update({item['Key']: item['Size'] for item in reply.get('Contents', [])})
        if not reply.get('IsTruncated'):
            return sizes
        token = reply['NextContinuationToken']


def delete_keys(client, bucket, keys):
    """Borra las claves en lotes de 1000; devuelve los errores (clave, código) que S3 reporta sin lanzar."""
    errors = []
    for start in range(0, len(keys), DELETE_BATCH):
        batch = keys[start:start+DELETE_BATCH]
        reply = client.delete_objects(Bucket=bucket, Delete={'Objects': [{'Key': k} for k in batch], 'Quiet': True})
        errors += [(e['Key'], e.get('Code', '?')) for e in (reply or {}).get('Errors', [])]
    return errors


def upload_web(salida, bucket, client, prefix='datos/'):
    """Sube los COG, luego ultimo.json y al final borra lo que ya no está en local."""
    salida = Path(salida)
    routes = read_routes(salida)
    remote = remote_sizes(client, bucket, prefix)
    result = {'subidos': 0, 'omitidos': 0, 'borrados': 0, 'bytes': 0}
    for route in routes:
        path, key = salida/route, prefix+route
        if remote.get(key) == path.stat().st_size:
            result['omitidos'] += 1
            continue
        client.upload_file(str(path), bucket, key, ExtraArgs=VISTA_ARGS if route.endswith('.webp') else COG_ARGS)
        result['subidos'] += 1
        result['bytes'] += path.stat().st_size
    manifest = salida/'ultimo.json'
    client.upload_file(str(manifest), bucket, prefix+'ultimo.json', ExtraArgs=MANIFEST_ARGS)
    result['subidos'] += 1
    result['bytes'] += manifest.stat().st_size
    local = {prefix+route for route in routes} | {prefix+'ultimo.json'}
    old = sorted(set(remote)-local)
    errors = delete_keys(client, bucket, old)
    if errors:
        detail = ', '.join(f'{key} ({code})' for key, code in errors[:10])
        raise RuntimeError(f'No se pudieron borrar {len(errors)} de {len(old)} objetos viejos '
                           f'(el mes nuevo y ultimo.json ya están subidos): {detail}')
    result['borrados'] = len(old)
    return result
