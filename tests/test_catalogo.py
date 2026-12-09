"""Catálogo de OCEANOS en solo lectura: el storage queda idéntico y los métodos del exportador funcionan."""
import sqlite3
import tempfile
import unittest
from pathlib import Path
import sin_red
from oceanos.catalog import Catalog
from exportador.catalogo import abrir_catalogo

setUpModule, tearDownModule = sin_red.setUpModule, sin_red.tearDownModule


def snapshot(root):
    """(ruta, tamaño, mtime) de todo lo que hay bajo root."""
    return sorted((str(p.relative_to(root)), p.stat().st_size, p.stat().st_mtime_ns) for p in Path(root).rglob('*'))


class CatalogoTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def test_missing_catalog_raises_and_creates_nothing(self):
        for storage in (self.root/'no_existe', self.root):
            with self.assertRaises(ValueError):
                abrir_catalogo(storage)
        self.assertEqual(list(self.root.iterdir()), [])

    def test_opened_catalog_serves_the_methods_export_uses_and_rejects_writes(self):
        Catalog(self.root/'storage').db.close()
        catalog = abrir_catalogo(self.root/'storage')
        self.addCleanup(catalog.db.close)
        self.assertEqual(catalog.storage, (self.root/'storage').resolve())
        self.assertEqual(catalog.db.execute('SELECT count(*) FROM compuestos').fetchone()[0], 0)
        self.assertEqual(catalog.products('a', 'z', 'S2', '2026-01-01', '2026-01-31'), [])
        with self.assertRaises(sqlite3.OperationalError):
            catalog.db.execute("INSERT INTO eventos(proceso) VALUES(NULL)")

    def test_storage_is_untouched_when_opened_and_closed(self):
        Catalog(self.root/'storage').db.close()
        before = snapshot(self.root)
        catalog = abrir_catalogo(self.root/'storage')
        catalog.db.execute('SELECT count(*) FROM compuestos').fetchone()
        catalog.db.close()
        self.assertEqual(snapshot(self.root), before)

