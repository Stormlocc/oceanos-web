"""Publicar: el mes que ve el público es una copia de un mes del historial.

salida/publico/<mes>/ son enlaces duros a salida/historial/<mes>/ (no ocupan disco) y salida/publico/ultimo.json es
la copia de su manifiesto. En el bucket, `subir` hace lo mismo con una copia dentro de S3.
"""
import json
import os
import shutil
from pathlib import Path
from exportador.exportar import MES, write_json


def mes_publicado(salida):
    """El mes de publico/ultimo.json, o None si aún no hay nada publicado."""
    ultimo = Path(salida)/'publico'/'ultimo.json'
    return json.loads(ultimo.read_text())['mes'] if ultimo.is_file() else None


def enlazar(origen, destino):
    """Copia el árbol `origen` en `destino` con enlaces duros."""
    for carpeta, _, archivos in os.walk(origen):
        relativa = Path(carpeta).relative_to(origen)
        (destino/relativa).mkdir(parents=True, exist_ok=True)
        for nombre in archivos:
            os.link(Path(carpeta)/nombre, destino/relativa/nombre)


def publicar(salida, mes):
    """Hace de `mes` el mes público; devuelve {'mes', 'anterior'}.

    ValueError, sin tocar publico/, si el mes no está en el historial. Si ya es el público y su manifiesto no
    cambió, no hace nada; si se volvió a exportar, lo actualiza.
    """
    salida = Path(salida)
    origen = salida/'historial'/mes
    archivo = origen/'manifiesto.json'
    if not MES.match(mes) or not archivo.is_file():
        raise ValueError(f'{mes} no está en {salida/"historial"}: exporte primero ese mes')
    manifiesto = json.loads(archivo.read_text())
    publico = salida/'publico'
    anterior = mes_publicado(salida)
    if anterior == mes and json.loads((publico/'ultimo.json').read_text()) == manifiesto:
        return {'mes': mes, 'anterior': anterior}
    publico.mkdir(exist_ok=True)
    parcial = publico/(mes+'.parcial')
    shutil.rmtree(parcial, ignore_errors=True)
    enlazar(origen, parcial)
    shutil.rmtree(publico/mes, ignore_errors=True)
    parcial.rename(publico/mes)
    write_json(publico/'ultimo.json', manifiesto)
    for viejo in publico.iterdir():          # al final: hasta aquí el ultimo.json anterior seguía completo
        if viejo.is_dir() and viejo.name != mes:
            shutil.rmtree(viejo)
    return {'mes': mes, 'anterior': anterior}
