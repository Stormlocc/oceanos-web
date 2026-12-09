"""Exportador de datos de OCEANOS para el sitio web Water2Coast (OCEANOS se usa solo como biblioteca de lectura)."""
from osgeo import gdal

# Nunca escribir .aux.xml junto a los archivos del storage de OCEANOS.
gdal.SetConfigOption('GDAL_PAM_ENABLED', 'NO')
gdal.UseExceptions()
