"""Subida al bucket: historial/ con todos los meses, el mes público por copia dentro de S3 y borrado de lo viejo."""
import json
from pathlib import Path

COG_ARGS = {'ContentType': 'image/tiff', 'CacheControl': 'public, max-age=31536000, immutable'}
VISTA_ARGS = {'ContentType': 'image/webp', 'CacheControl': 'public, max-age=31536000, immutable'}
MANIFEST_ARGS = {'ContentType': 'application/json; charset=utf-8', 'CacheControl': 'public, max-age=300'}
DELETE_BATCH = 1000


def unique(items):
    """Sin repetidos, en el orden en que llegan (capas antes que vistas)."""
    return list(dict.fromkeys(items))


def manifest_routes(path, data):
    """Rutas de capas y vistas de un manifiesto; ValueError si no es versión 2 con capas."""
    if data.get('version') != 2 or not data.get('capas'):
        raise ValueError(f'{path} no es un manifiesto versión 2 con capas: vuelva a correr `python -m exportador exportar`')
    return unique([layer['ruta'] for layer in data['capas']]+[v['ruta'] for v in data.get('vistas', [])])


def read_trees(salida):
    """Lo que hay que subir: {'meses': [...], 'historial': [rutas], 'publico': (mes, [rutas])}.

    ValueError (antes de tocar la red) si falta historial/meses.json, un manifiesto, un archivo o el mes público,
    o si la carpeta tiene la estructura anterior (ultimo.json suelto, sin historial/).
    """
    salida = Path(salida)
    indice = salida/'historial'/'meses.json'
    if not indice.is_file():
        raise ValueError(f'No existe {indice}: esta carpeta no tiene historial/ (¿estructura anterior?). Exporte los meses '
                         'con `python -m exportador exportar --mes AAAA-MM` y elija el público con `publicar --mes AAAA-MM`')
    meses = [m['mes'] for m in json.loads(indice.read_text())['meses']]
    historial = []
    for mes in meses:
        path = salida/'historial'/mes/'manifiesto.json'
        if not path.is_file():
            raise ValueError(f'meses.json lista {mes} pero falta {path}')
        historial += manifest_routes(path, json.loads(path.read_text()))
    missing = [r for r in historial if not (salida/'historial'/r).is_file()]
    if missing:
        raise ValueError(f'Faltan {len(missing)} archivos del historial en {salida}, p. ej. historial/{missing[0]}')
    ultimo = salida/'publico'/'ultimo.json'
    if not ultimo.is_file():
        raise ValueError(f'No hay mes público ({ultimo}): elija uno con `python -m exportador publicar --mes AAAA-MM`')
    data = json.loads(ultimo.read_text())
    publico = manifest_routes(ultimo, data)
    if data.get('mes') not in meses or set(publico)-set(historial):
        raise ValueError(f'El mes público ({data.get("mes")}) no coincide con el historial: vuelva a correr `publicar`')
    if json.loads((salida/'historial'/data['mes']/'manifiesto.json').read_text()) != data:
        raise ValueError(f'{data["mes"]} se volvió a exportar después de publicarlo: corra '
                         f'`python -m exportador publicar --mes {data["mes"]}` antes de subir')
    return {'meses': meses, 'historial': historial, 'publico': (data['mes'], publico)}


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
    """Sube historial/ y el mes público con un orden que nunca deja un manifiesto apuntando a algo que falta.

    1. COG y vistas del historial (los que faltan o cambiaron de tamaño).
    2. El manifiesto de cada mes y luego historial/meses.json.
    3. El mes público, copiado dentro de S3 desde historial/ (no se vuelve a subir).
    4. publico/ultimo.json.
    5. Al final borra lo que ya no está en local bajo el prefijo (meses quitados, el mes público anterior,
       la estructura vieja).
    """
    salida = Path(salida)
    trees = read_trees(salida)
    remote = remote_sizes(client, bucket, prefix)
    result = {'subidos': 0, 'omitidos': 0, 'copiados': 0, 'borrados': 0, 'bytes': 0}
    local = set()

    def put(path, key, extra):
        client.upload_file(str(path), bucket, key, ExtraArgs=extra)
        result['subidos'] += 1
        result['bytes'] += path.stat().st_size
        local.add(key)

    for route in trees['historial']:
        path, key = salida/'historial'/route, f'{prefix}historial/{route}'
        local.add(key)
        if remote.get(key) == path.stat().st_size:
            result['omitidos'] += 1
            continue
        put(path, key, VISTA_ARGS if route.endswith('.webp') else COG_ARGS)
    for mes in trees['meses']:
        put(salida/'historial'/mes/'manifiesto.json', f'{prefix}historial/{mes}/manifiesto.json', MANIFEST_ARGS)
    put(salida/'historial'/'meses.json', f'{prefix}historial/meses.json', MANIFEST_ARGS)
    _, routes = trees['publico']
    for route in routes:
        source, key = f'{prefix}historial/{route}', f'{prefix}publico/{route}'
        local.add(key)
        if remote.get(key) == (salida/'historial'/route).stat().st_size:
            result['omitidos'] += 1
            continue
        client.copy_object(Bucket=bucket, Key=key, CopySource={'Bucket': bucket, 'Key': source}, MetadataDirective='COPY')
        result['copiados'] += 1
    put(salida/'publico'/'ultimo.json', f'{prefix}publico/ultimo.json', MANIFEST_ARGS)
    old = sorted(set(remote)-local)
    errors = delete_keys(client, bucket, old)
    if errors:
        detail = ', '.join(f'{key} ({code})' for key, code in errors[:10])
        raise RuntimeError(f'No se pudieron borrar {len(errors)} de {len(old)} objetos viejos '
                           f'(los meses y publico/ultimo.json ya están subidos): {detail}')
    result['borrados'] = len(old)
    return result
