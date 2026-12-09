"""Apertura del catálogo de OCEANOS en solo lectura (Catalog abre en lectura y escritura aun para leer)."""
import sqlite3
from pathlib import Path
from oceanos.catalog import Catalog


def abrir_catalogo(storage):
    """Catalog de `storage` sin escribir nada: no crea carpetas, no migra, no respalda, no ejecuta el esquema.

    ValueError si no existe storage/catalog/catalog.sqlite. Se evita `Catalog.__init__` (abre en lectura y
    escritura, crea el catálogo vacío si falta y migra versiones viejas).

    SQLite con `mode=ro` crea los archivos -shm y -wal junto a una base en modo WAL; si no hay un -wal
    (nadie escribiendo) se abre `immutable=1`, que no toca el disco. Si hay -wal se abre `mode=ro` para ver
    lo que aún no se consolidó.
    """
    storage = Path(storage).resolve()
    path = storage/'catalog'/'catalog.sqlite'
    if not path.is_file():
        raise ValueError(f'No existe el catálogo de OCEANOS en {path}: revise --storage')
    catalog = Catalog.__new__(Catalog)
    catalog.storage = storage
    catalog.db = conectar(path)
    catalog.db.row_factory = sqlite3.Row
    return catalog


def conectar(path):
    """Conexión de solo lectura; ValueError si no es una base SQLite legible."""
    wal = path.with_name(path.name+'-wal')
    modes = ['mode=ro', 'immutable=1'] if wal.exists() else ['immutable=1', 'mode=ro']
    for index, mode in enumerate(modes):
        db = sqlite3.connect(f'file:{path}?{mode}', uri=True)
        try:
            db.execute('SELECT count(*) FROM sqlite_master').fetchone()
            return db
        except sqlite3.Error as error:
            db.close()
            if index:
                raise ValueError(f'No se pudo abrir el catálogo {path} en solo lectura: {error}') from error
