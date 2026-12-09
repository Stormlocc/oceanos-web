"""Exportador de datos de OCEANOS para el sitio web Water2Coast (OCEANOS se usa solo como biblioteca de lectura)."""
from osgeo import gdal

# Nunca escribir .aux.xml junto a los archivos del storage de OCEANOS.
gdal.SetConfigOption('GDAL_PAM_ENABLED', 'NO')
gdal.UseExceptions()

import os as _os
import sys as _sys
from pathlib import Path as _Path

# GDAL/PROJ instalados con conda o micromamba buscan proj.db en <prefijo>/share/proj; algunas terminales no
# exportan PROJ_DATA y entonces EPSG:3857 falla. Se completa solo si falta y la carpeta existe.
_proj = _Path(_sys.prefix)/'share'/'proj'
if not _os.environ.get('PROJ_DATA') and (_proj/'proj.db').is_file():
    _os.environ['PROJ_DATA'] = str(_proj)
