# Exportador de datos para el sitio (plan 1 de 4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build, inside `oceanos-web`, a Python exporter (`exportador`) that reads OCEANOS storage and writes what the Water2Coast site needs. It uploads the result to the `oceanos-web` bucket. Outputs:
- latest closed month, in Web Mercator;
- exact values at full resolution;
- monthly composite, daily water-quality scenes (masked and merged per day), and daily sargassum with `escena_origen`;
- summaries per layer and days with imagery, in `ultimo.json` v2.

**Architecture:**
- OCEANOS (`~/projects/oceanos`) is imported as a **read-only library** through `PYTHONPATH`. No file in that repo is modified, by user instruction.
- Reused functions:
  - `oceanos.catalog.Catalog`
  - `oceanos.config.profile` / `PROFILE`
  - `oceanos.componer.write_monthly` / `last_day`
  - `oceanos.web.latest_month` / `wgs84_bounds` / `units` / `scenes` / `selected`
  - `oceanos.subir.s3_client`
- **Daily water-quality scene:** this is the monthly composite applied to the products of a single day. `write_monthly` with `media_ponderada` uses the same mask and per-pixel glint choice. It is written to a UTM working folder and converted to a web COG.
- **Read and write locations:** the exporter never writes into the storage. It reads from `--storage` (default `datos-locales/storage`) and writes to `--salida` (default `datos-locales/web`).

**Tech Stack:** Python 3 in the micromamba `acolite` environment (GDAL, numpy, boto3 are already there), and unittest.

**Spec:** `docs/superpowers/specs/2026-12-09-sitio-water2coast-fase1-design.md`, sections 5, 6.2 and 7.

**Sequence:**
1. This plan.
2. Base site, home page and content pages.
3. Map viewer.
4. AWS deployment.

## Global Constraints

- **Do not modify anything under `~/projects/oceanos` or `/mnt/e`.** Improvements for OCEANOS go in `docs/sugerencias-oceanos.md` in this repo.
- **Repo:** `~/projects/oceanos-web`, branch `exportador` created from `main`.
- **Test command:** `env PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=.:tests:$HOME/projects/oceanos:$HOME/projects/oceanos/tests ~/.local/bin/micromamba run -p ~/micromamba/envs/acolite python -m unittest discover -s tests`. All tests pass at the end of every task.
- **No network in tests:** every test module starts with `import sin_red` (OCEANOS helper) and `setUpModule, tearDownModule = sin_red.setUpModule, sin_red.tearDownModule`.
- **Test fixtures:** the OCEANOS test helpers are imported read-only from `test_superimagen` (`StorageCase`, `config_for`, `ZONE`, `SHAPE`, `full`, `GRID`) and from `oceanos.escenas.write_cog`.
- **Code style:** Spanish for names, docstrings and messages, following OCEANOS. Short functions. No new dependencies.
- **Published variables (`VARIABLES`):** `('TUR_', 'SPM_', 'chl_oc2', 'chl_oc2f', 'chl_oc3', 'chl_oc4', 'chl_re_gons', 'chl_ci', 'qaa_v6_Kd_490', 'ndci', 'fai', 'ndvi')`. `DAILY_VARIABLES` is the same tuple without `'fai'` and `'ndvi'`. `COUNTS = ('n_observaciones', 'fecha_origen')`. Matching uses `oceanos.web.selected`.
- **COG options:** `TILING_SCHEME=GoogleMapsCompatible`, `COMPRESS=DEFLATE`, `PREDICTOR=YES`, `BLOCKSIZE=256`, `OVERVIEWS=AUTO`, `BIGTIFF=IF_SAFER`.
  - Full resolution always uses `RESAMPLING=NEAREST`.
  - `OVERVIEW_RESAMPLING` is `AVERAGE` for continuous layers and `NEAREST` for discrete ones (not Float32, or in `COUNTS`, or `escena_origen`).
- **Month:** the latest closed month is `oceanos.web.latest_month(catalog, aoi)`. OCEANOS only builds composites for complete months.
- **Bucket:** `oceanos-web`, prefix `datos/`. AWS profile `oceanos`, region `us-east-2`. Overrides: `OCEANOS_WEB_BUCKET`, `OCEANOS_AWS_PROFILE`, `OCEANOS_AWS_REGION`.
- **`ultimo.json`:**
  - Each layer has these keys: `zona`, `sensor`, `tipo` (`mensual` | `escena_diaria` | `sargazo_diario`), `periodo`, `metodo`, `variable`, `unidades`, `ruta` (`<AAAA-MM>/<zona>/<sensor>/<tipo>[/<fecha>]/<variable>.tif`), `bytes`, `limites_wgs84`, `n_escenas`, `escenas`, `resumen`.
  - Top-level keys: `version: 2`, `mes`, `aoi`, `metodo`, `generado_utc`, `crs: 'EPSG:3857'`, `capas`, `bytes`, `zonas_sensores`, `dias`.
  - Written with `allow_nan=False`.

## Review Focus

1. **A day with one scene that covers half the zone:** the daily layer has NaN outside the scene, never 0. Task 2.
2. **Pixels with cirrus, or glint above `discard_above`:** they do not appear in the daily scene. Task 2.
3. **A layer that is entirely NaN** (a cloudy day that passed as OK): `"resumen": null` with no NaN in the JSON. Task 3.
4. **Count and date layers, `escena_origen`, and negative FAI:** NEAREST does not invent values, and percentiles keep the sign. Tasks 1 and 3.
5. **An interrupted upload:** `ultimo.json` goes up after the COGs, and old objects are deleted last. Task 4.

---

### Task 1: Package, web COG with exact values, and monthly composite and sargassum export

**Files:**
- Create: `exportador/__init__.py`
- Create: `exportador/capas.py`: `VARIABLES`, `DAILY_VARIABLES`, `COUNTS`, `WEB_OPTIONS`, `discrete`, `web_cog`.
- Create: `exportador/exportar.py`: `export`.
- Create: `exportador/__main__.py`: CLI with the `exportar` subcommand.
- Create: `exportador/README.md`: what the exporter does, how to run it and how to test it.
- Test: `tests/test_exportar.py`

**Interfaces:**
- Produces:
  - `discrete(path: Path) -> bool`
  - `web_cog(source: Path, target: Path) -> int`: bytes written.
  - `export(catalog, aoi: str, salida: Path, month: str | None = None, method: str = 'media_ponderada', configs: list = ()) -> dict`:
    - writes `salida/<mes>/...` and `salida/ultimo.json` and returns the manifest;
    - builds the whole month in `salida/<mes>.parcial` and renames it at the end;
    - deletes earlier months in `salida`;
    - raises `ValueError` when there is no month or no layers.
    - For `mensual`: the `VARIABLES` and `COUNTS` of the composite with method `method`.
    - For `sargazo_diario`: `fai` plus `escena_origen` when it exists.
- CLI: `python -m exportador exportar [--storage datos-locales/storage] [--salida datos-locales/web] [--mes AAAA-MM] [--sensor S2|Landsat|OLCI ...]`.
  - It loads `oceanos.config.profile(PROFILE, family)` for each sensor family: `sentinel2`, `landsat`, `olci`.
  - It prints one line: month, number of layers, size and zones/sensors.

- [ ] **Step 1: Write the failing tests.** Copy the `WebTests` fixture from `~/projects/oceanos/tests/test_web.py`: a 600×600 grid at Fajardo with a September monthly composite, an August one and daily sargassum. Add `escena_origen.tif` (Int32, nodata 0, value 7) to the sargassum folder. Keep the random array as `self.values` and set `self.out = Path(self.temp.name)/'web'`.

```python
def test_month_in_web_mercator_with_exact_values(self):
    manifest = export(self.cat, AOI, self.out)
    self.assertEqual((manifest['mes'], manifest['version']), ('2026-09', 2))
    kinds = {(l['tipo'], l['variable']) for l in manifest['capas']}
    self.assertEqual(kinds, {('mensual', 'chl_oc3'), ('mensual', 'n_observaciones'),
                             ('sargazo_diario', 'fai'), ('sargazo_diario', 'escena_origen')})
    chl = next(l for l in manifest['capas'] if l['variable'] == 'chl_oc3')
    self.assertEqual(chl['ruta'], '2026-09/fajardo_culebra/S2/mensual/chl_oc3.tif')
    web = gdal.Open(str(self.out/chl['ruta']))
    self.assertEqual(web.GetMetadata('IMAGE_STRUCTURE')['LAYOUT'], 'COG')
    self.assertGreater(web.GetRasterBand(1).GetOverviewCount(), 0)
    values = web.ReadAsArray(); valid = values[np.isfinite(values)]
    self.assertTrue(np.isin(valid, self.values[np.isfinite(self.values)]).all())   # NEAREST: valor real de OCEANOS
    origin = gdal.Open(str(self.out/next(l['ruta'] for l in manifest['capas'] if l['variable'] == 'escena_origen'))).ReadAsArray()
    self.assertEqual(set(np.unique(origin[origin != 0]).tolist()), {7})

def test_never_writes_into_storage_and_replaces_old_month(self):
    (self.out/'2026-08').mkdir(parents=True)
    before = sorted(p for p in Path(self.storage).rglob('*'))
    export(self.cat, AOI, self.out)
    self.assertEqual(sorted(p for p in Path(self.storage).rglob('*') if 'catalog' not in p.parts),
                     [p for p in before if 'catalog' not in p.parts])
    self.assertEqual(sorted(p.name for p in self.out.iterdir()), ['2026-09', 'ultimo.json'])

def test_landsat_oc2_is_published(self):
    from oceanos.web import selected
    from exportador.capas import VARIABLES
    self.assertTrue(selected('chl_oc2f', VARIABLES))
```

- [ ] **Step 2: Run them and verify they fail.** Expected: `ModuleNotFoundError: exportador`.
- [ ] **Step 3: Implement** following the Interfaces above. In this task every layer gets `'resumen': None` and the manifest gets `'dias': {}`; Task 3 fills them in.
- [ ] **Step 4: Run the full suite.** Expected: PASS.
- [ ] **Step 5: Commit** with `feat(exportador): COG web con valor exacto, compuesto mensual y sargazo con escena_origen`.

---

### Task 2: Daily water-quality scenes

**Files:**
- Create: `exportador/diario.py`
- Modify: `exportador/exportar.py`, which uses `configs`.
- Test: `tests/test_diario.py`

**Interfaces:**
- Consumes: `oceanos.componer.write_monthly(storage, config, zone, members, method, target) -> int`, `oceanos.componer.last_day(month)`, `Catalog.products(aoi, zone, sensor, first, last)` and `oceanos.escenas.SENSOR_TAG`.
- Produces:
  - `daily_scenes(catalog, config, month: str, trabajo: Path) -> list[tuple[str, str, str, Path, list[str]]]`:
    - returns `(zona, sensor, fecha, carpeta_utm, escenas)` for every zone in `config['zones']` and every day with OK products of the `config['family']` sensor;
    - before calling `write_monthly`, it replaces each member's `variables` with only the files whose stem passes `selected(stem, DAILY_VARIABLES)`, so it never reads Rrs, which the local copy does not have;
    - writes to `trabajo/<zona>/<sensor>/<fecha>`.
  - In `export`: for every config, the `escena_diaria` layers use `metodo='media_ponderada'`, `n_escenas=len(escenas)` and `escenas` set to the day's scene names. `salida/.trabajo` is deleted inside a `finally`.

- [ ] **Step 1: Write the failing tests**

```python
class DailyTests(StorageCase):
    def setUp(self):
        super().setUp()
        self.out = Path(self.temp.name)/'web'
        self.config = config_for('2025-12-01', '2026-01-01')
        half = full(0.001); half[:, 3:] = np.nan
        cirrus = np.zeros(SHAPE, bool); cirrus[0, 0] = True
        self.product('19QGV', '2025-12-16', {'chl_oc3': full(10.0), 'Rrs_665': full(1.0)}, half, flags={1: cirrus})
        self.product('19QFV', '2025-12-16', {'chl_oc3': full(20.0)}, 0.003)
        search = self.cat.search_start('CDSE', self.config, 1); self.cat.search_finish(search, 'OK', {'count': 0})
        componer.update(self.cat, self.config, [ZONE], today='2026-01-05')

    def test_daily_scene_is_masked_merged_and_exported(self):
        manifest = export(self.cat, 'water2coast_v1', self.out, configs=[self.config])
        daily = [l for l in manifest['capas'] if l['tipo'] == 'escena_diaria']
        self.assertEqual({(l['periodo'], l['variable']) for l in daily}, {('2025-12-16', 'chl_oc3')})
        layer = daily[0]
        self.assertEqual(layer['ruta'], f'2025-12/{ZONE}/S2/escena_diaria/2025-12-16/chl_oc3.tif')
        self.assertEqual(layer['n_escenas'], 2)
        values = gdal.Open(str(self.out/layer['ruta'])).ReadAsArray()
        self.assertEqual(set(np.unique(values[np.isfinite(values)]).tolist()), {10.0, 20.0})
        self.assertFalse((self.out/'.trabajo').exists())

    def test_missing_rrs_files_are_not_read(self):
        for path in self.storage.rglob('Rrs_*.tif'): path.unlink()       # como la copia local
        export(self.cat, 'water2coast_v1', self.out, configs=[self.config])   # no lanza

    def test_without_configs_there_are_no_daily_layers(self):
        manifest = export(self.cat, 'water2coast_v1', self.out)
        self.assertFalse([l for l in manifest['capas'] if l['tipo'] == 'escena_diaria'])
```

- [ ] **Step 2: Run them and verify they fail.** Expected: `ModuleNotFoundError: exportador.diario`, or `TypeError` on `configs`.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the full suite.** Expected: PASS.
- [ ] **Step 5: Commit** with `feat(exportador): escenas diarias de calidad de agua enmascaradas y unidas por día`.

---

### Task 3: Summaries and days with imagery

**Files:**
- Modify: `exportador/capas.py`, adding `summary`.
- Modify: `exportador/exportar.py`
- Test: `tests/test_exportar.py`

**Interfaces:**
- Produces: `summary(path: Path) -> dict | None`.
  - It returns `{'mediana', 'p10', 'p90', 'p99', 'maximo', 'n_validos'}` from the finite values of the UTM source file.
  - Floats are rounded to 6 significant digits; `n_validos` is an int.
  - It returns `None` when there are no finite values.
  - Only continuous layers get a summary; discrete ones get `None`.
- Produces in `export`: `'dias': {'<zona>/<sensor>': ['AAAA-MM-DD', ...]}`, with the dates that have OK products in the month for every published zone/sensor.

- [ ] **Step 1: Write the failing tests**

```python
def test_layer_summaries_and_days(self):
    manifest = export(self.cat, AOI, self.out)
    chl = next(l for l in manifest['capas'] if l['variable'] == 'chl_oc3')
    valid = self.values[np.isfinite(self.values)]
    self.assertAlmostEqual(chl['resumen']['mediana'], float(np.median(valid)), 5)
    self.assertAlmostEqual(chl['resumen']['p90'], float(np.percentile(valid, 90)), 5)
    self.assertEqual(chl['resumen']['n_validos'], 500*600)
    self.assertIsNone(next(l for l in manifest['capas'] if l['variable'] == 'n_observaciones')['resumen'])
    self.assertEqual(manifest['dias'], {'fajardo_culebra/S2': ['2026-09-20']})
    json.loads((self.out/'ultimo.json').read_text())

def test_all_nan_and_negative_summaries(self):
    empty, negative = Path(self.temp.name)/'vacio.tif', Path(self.temp.name)/'neg.tif'
    write_cog(empty, [np.full((600, 600), np.nan, np.float32)], GRID)
    data = np.full((600, 600), np.nan, np.float32); data[0, :3] = [-0.02, -0.01, 0.03]
    write_cog(negative, [data], GRID)
    self.assertIsNone(summary(empty))
    self.assertAlmostEqual(summary(negative)['mediana'], -0.01, 6)
```

- [ ] **Step 2: Run them and verify they fail.** Expected: FAIL, because `resumen` is `None` or `summary` does not exist.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the full suite.** Expected: PASS.
- [ ] **Step 5: Commit** with `feat(exportador): resumen por capa y días con imagen en ultimo.json v2`.

---

### Task 4: Upload to the `oceanos-web` bucket

**Files:**
- Create: `exportador/subir.py`
- Modify: `exportador/__main__.py`, adding the `subir` subcommand.
- Modify: `exportador/README.md`
- Test: `tests/test_subir.py`

**Interfaces:**
- Consumes: `oceanos.subir.s3_client(profile, region)`.
- Produces: `upload_web(salida: Path, bucket: str, client, prefix: str = 'datos/') -> dict`, which returns `{'subidos', 'omitidos', 'borrados', 'bytes'}`.
  - Before uploading anything, it validates that `ultimo.json` exists and that every `ruta` in the manifest exists locally. Otherwise it raises `ValueError`.
  - Order:
    1. The month's COGs, with `ContentType='image/tiff'` and `CacheControl='public, max-age=31536000, immutable'`. A COG is skipped when the same key already exists with the same size, according to `list_objects_v2` under the prefix with pagination.
    2. `ultimo.json`, with `ContentType='application/json; charset=utf-8'` and `CacheControl='public, max-age=300'`.
    3. Deletion of every object under `prefix` that is not local, with `delete_objects` in batches of 1000.
- CLI: `python -m exportador subir [--salida datos-locales/web] [--bucket ...] [--perfil-aws ...] [--region ...]`.

- [ ] **Step 1: Write the failing tests.** Use a `FakeS3` that records `(operación, clave)` in `log`, and `ExtraArgs` per key in `extra`.

```python
def test_uploads_month_then_manifest_then_deletes_old(self):
    result = upload_web(self.out, 'oceanos-web', self.s3)     # en S3 ya hay datos/2026-08/viejo.tif
    self.assertEqual(self.s3.log, [('put', 'datos/2026-09/z/S2/mensual/chl.tif'), ('put', 'datos/ultimo.json'),
                                   ('delete', 'datos/2026-08/viejo.tif')])
    self.assertEqual(self.s3.extra['datos/ultimo.json']['CacheControl'], 'public, max-age=300')
    self.assertEqual(self.s3.extra['datos/2026-09/z/S2/mensual/chl.tif']['ContentType'], 'image/tiff')
    self.assertEqual(result['borrados'], 1)

def test_same_size_cog_is_skipped(self): ...           # segunda corrida → subidos == 1, omitidos == 1
def test_missing_layer_aborts_before_upload(self): ... # ruta sin archivo → ValueError y log vacío
```

- [ ] **Step 2: Run them and verify they fail.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the full suite** and `python -m exportador subir -h`. Expected: PASS, and the help is shown.
- [ ] **Step 5: Commit** with `feat(exportador): subir al bucket oceanos-web (COG inmutables, ultimo.json al final, borra lo viejo)`.

---

### Task 5: Real run on the local copy and the measurement record

- [ ] **Step 1:** Run `python -m exportador exportar` on `datos-locales/storage` (the 2026-09 copy). Expected: layers for the 3 sensors and the 4 zones, and `escena_diaria` for every day with imagery.
- [ ] **Step 2:** Validate with `gdalinfo` one S2 COG and one OLCI COG: COG layout, EPSG:3857 and overviews.
- [ ] **Step 3:** Write `docs/datos-reales.md` with:
  - real size per sensor and type;
  - days with imagery per zone and sensor;
  - Kd490 medians per zone and `2,3/mediana`;
  - S2 and OLCI daily coverage as `n_validos` against the monthly composite.
- [ ] **Step 4:** Upload to the bucket only with the user's go-ahead and after `aws login --profile oceanos`.
- [ ] **Step 5: Commit** `docs/datos-reales.md`.
