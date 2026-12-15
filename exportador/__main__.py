"""Línea de comandos: python -m exportador exportar."""
import argparse
import os
import sys
from pathlib import Path
from oceanos.config import PROFILE, profile
from .catalogo import abrir_catalogo
from .exportar import export
from .publicar import publicar
from .subir import upload_web
from .vistas import vistas

FAMILIES = {'S2': 'sentinel2', 'Landsat': 'landsat', 'OLCI': 'olci'}
# Fusión multisensor de OCEANOS (fase 2): no tiene perfil propio, sale de los compuestos del catálogo.
SENSORS = (*FAMILIES, 'Fusion')


def size(nbytes):
    """Tamaño legible en MB."""
    return f'{nbytes/1e6:.1f} MB'


def parser():
    main = argparse.ArgumentParser(prog='python -m exportador', description=__doc__)
    commands = main.add_subparsers(dest='command', required=True)
    cmd = commands.add_parser('exportar', help='COG web de un mes en historial/<mes>/ y meses.json (sin red)')
    cmd.add_argument('--storage', type=Path, default=Path('datos-locales/storage'), help='storage de OCEANOS (solo lectura)')
    cmd.add_argument('--salida', type=Path, default=Path('datos-locales/web'), help='carpeta de salida')
    cmd.add_argument('--mes', metavar='AAAA-MM', help='mes a publicar. Por defecto el último con compuesto mensual')
    cmd.add_argument('--sensor', nargs='+', choices=list(SENSORS), help='sensores a publicar. Por defecto todos')
    vi = commands.add_parser('vistas', help='pinta las vistas de un mes del historial (WebP) y las añade a su manifiesto (sin red)')
    vi.add_argument('--salida', type=Path, default=Path('datos-locales/web'), help='carpeta generada por exportar')
    vi.add_argument('--mes', metavar='AAAA-MM', required=True, help='mes del historial')
    pu = commands.add_parser('publicar', help='hace de un mes del historial el mes público (publico/ y ultimo.json; sin red)')
    pu.add_argument('--salida', type=Path, default=Path('datos-locales/web'), help='carpeta generada por exportar')
    pu.add_argument('--mes', metavar='AAAA-MM', required=True, help='mes del historial que verá el público')
    up = commands.add_parser('subir', help='sube historial/ y el mes público al bucket (COG, luego manifiestos, y borra lo viejo)')
    up.add_argument('--salida', type=Path, default=Path('datos-locales/web'), help='carpeta generada por exportar')
    up.add_argument('--bucket', default=os.environ.get('OCEANOS_WEB_BUCKET', 'oceanos-web'),
                    help='bucket del sitio. Por defecto $OCEANOS_WEB_BUCKET o oceanos-web')
    up.add_argument('--perfil-aws', dest='aws_profile', default=os.environ.get('OCEANOS_AWS_PROFILE', 'oceanos'),
                    metavar='PERFIL', help='perfil de AWS CLI. Por defecto $OCEANOS_AWS_PROFILE o oceanos')
    up.add_argument('--region', default=os.environ.get('OCEANOS_AWS_REGION', 'us-east-2'), help='región del bucket')
    return main


def exportar(args):
    sensors = args.sensor or list(SENSORS)
    # Con solo --sensor Fusion, el perfil de S2 sirve para el AOI; export no recalcula sus escenas diarias.
    configs = [profile(PROFILE, FAMILIES[s]) for s in sensors if s in FAMILIES] or [profile(PROFILE, 'sentinel2')]
    catalog = abrir_catalogo(args.storage)
    try:
        manifest = export(catalog, configs[0]['aoi']['id'], args.salida, args.mes, configs=configs, sensors=sensors)
    finally:
        catalog.db.close()
    print(f"Web {manifest['mes']}: {len(manifest['capas'])} capas, {size(manifest['bytes'])} · "
          f"{', '.join(manifest['zonas_sensores'])}")
    pintar(args, manifest['mes'])


def pintar(args, mes=None):
    lista = vistas(args.salida, mes or args.mes)
    print(f"Vistas: {len(lista)} imágenes, {size(sum(v['bytes'] for v in lista))}")


def hacer_publico(args):
    result = publicar(args.salida, args.mes)
    antes = f" (antes {result['anterior']})" if result['anterior'] and result['anterior'] != result['mes'] else ''
    print(f"Mes público: {result['mes']}{antes}. Falta `subir` para que llegue al bucket.")


def subir(args):
    from oceanos.subir import s3_client
    result = upload_web(args.salida, args.bucket, s3_client(args.aws_profile, args.region))
    print(f"Subido a {args.bucket}: {result['subidos']} archivos ({size(result['bytes'])}), "
          f"{result['copiados']} copiados al mes público, {result['omitidos']} sin cambios, {result['borrados']} borrados")


def aws_error(error):
    """Verdadero si es un error de boto3/botocore (se importa aquí para no exigirlo en `exportar`)."""
    try:
        from botocore.exceptions import BotoCoreError, ClientError
    except ImportError:
        return False
    return isinstance(error, (BotoCoreError, ClientError))


def main(argv=None):
    args = parser().parse_args(argv)
    try:
        {'exportar': exportar, 'vistas': pintar, 'publicar': hacer_publico, 'subir': subir}[args.command](args)
    except (ValueError, RuntimeError) as error:
        print(error, file=sys.stderr)
        return 1
    except Exception as error:
        if not aws_error(error):
            raise
        print(f'Error de AWS: {error}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
