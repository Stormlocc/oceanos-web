"""Línea de comandos: python -m exportador exportar."""
import argparse
import sys
from pathlib import Path
from oceanos.catalog import Catalog
from oceanos.config import PROFILE, profile
from .exportar import export

FAMILIES = {'S2': 'sentinel2', 'Landsat': 'landsat', 'OLCI': 'olci'}


def size(nbytes):
    """Tamaño legible en MB."""
    return f'{nbytes/1e6:.1f} MB'


def parser():
    main = argparse.ArgumentParser(prog='python -m exportador', description=__doc__)
    commands = main.add_subparsers(dest='command', required=True)
    cmd = commands.add_parser('exportar', help='COG web del último mes y ultimo.json (sin red)')
    cmd.add_argument('--storage', type=Path, default=Path('datos-locales/storage'), help='storage de OCEANOS (solo lectura)')
    cmd.add_argument('--salida', type=Path, default=Path('datos-locales/web'), help='carpeta de salida')
    cmd.add_argument('--mes', metavar='AAAA-MM', help='mes a publicar. Por defecto el último con compuesto mensual')
    cmd.add_argument('--sensor', nargs='+', choices=list(FAMILIES), help='sensores a publicar. Por defecto todos')
    return main


def exportar(args):
    sensors = args.sensor or list(FAMILIES)
    configs = [profile(PROFILE, FAMILIES[s]) for s in sensors]
    catalog = Catalog(args.storage)
    try:
        args.salida.mkdir(parents=True, exist_ok=True)
        manifest = export(catalog, configs[0]['aoi']['id'], args.salida, args.mes, configs=configs, sensors=sensors)
    finally:
        catalog.db.close()
    print(f"Web {manifest['mes']}: {len(manifest['capas'])} capas, {size(manifest['bytes'])} · "
          f"{', '.join(manifest['zonas_sensores'])}")


def main(argv=None):
    args = parser().parse_args(argv)
    try:
        exportar(args)
    except ValueError as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
