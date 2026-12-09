# `oceanos web` para el sitio (plan 1 de 4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ampliar `oceanos web` (repo `~/projects/oceanos`) para que publique lo que el sitio Water2Coast necesita:
- valores exactos de OCEANOS en el nivel completo;
- escenas diarias de calidad de agua, enmascaradas y unidas por día;
- `escena_origen` del sargazo;
- resúmenes por capa y días con imagen.

Añadir además `oceanos subir-web`, que lo sube al bucket `oceanos-web`.

**Architecture:**
- La escena diaria unida es el compuesto mensual de un solo día. Se escribe con `componer.write_monthly` (método `media_ponderada`) sobre los productos de ese día, en una carpeta de trabajo en UTM. Después se convierte con `web_cog`, igual que el resto de las capas.
- Los resúmenes salen del ráster UTM de origen.
- `subir_web.py` reutiliza `subir.s3_client`.

**Tech Stack:** Python 3 en el entorno micromamba `acolite`, GDAL, numpy, boto3 y unittest (las pruebas no usan red: `sin_red`).

**Spec:** `~/projects/oceanos-web/docs/superpowers/specs/2026-12-09-sitio-water2coast-fase1-design.md`, secciones 5, 6.2 y 7.

**Plan sequence:**
1. Este plan.
2. Sitio base, portada y páginas.
3. Visor.
4. Despliegue en AWS.

Cada uno se escribe cuando termine el anterior.

## Global Constraints

- **Repo:** `~/projects/oceanos`. Trabajar en una rama nueva `web-sitio` creada desde la rama actual (`git switch -c web-sitio`).
- **Pruebas:** `env PYTHONPATH=.:tests ~/.local/bin/micromamba run -p ~/micromamba/envs/acolite python -m unittest discover -s tests`. Todas pasan al final de cada tarea.
- **Sin red en las pruebas:** cada módulo de pruebas nuevo hace `setUpModule, tearDownModule = sin_red.setUpModule, sin_red.tearDownModule`.
- **Estilo del repo:** docstrings, nombres y mensajes en español; funciones cortas; sin dependencias nuevas.
- **Mes publicado:** solo el último mes cerrado. `latest_month()` ya cumple, porque `componer.update` solo compone meses completos (`month_complete`). No se toca.
- **Bucket por defecto:** `oceanos-web`, bajo el prefijo `datos/`. Perfil AWS `oceanos`, región `us-east-2`, con las mismas variables de entorno que `subir`: `OCEANOS_AWS_PROFILE` y `OCEANOS_AWS_REGION`. El bucket se puede cambiar con `OCEANOS_WEB_BUCKET`.
- **Rutas en `ultimo.json`:** siguen siendo relativas a `storage/web/` (`<AAAA-MM>/...`). Las capas existentes conservan sus claves (`zona`, `sensor`, `tipo`, `periodo`, `metodo`, `variable`, `unidades`, `ruta`, `bytes`, `limites_wgs84`, `n_escenas`, `escenas`).

## Review Focus

1. **Día con una sola escena que cubre media zona:** la capa diaria debe tener NaN fuera de la escena, no ceros. La prueba de la Task 2 verifica NaN donde la escena no tiene datos.
2. **Píxel con cirros o glint por encima de `discard_above`:** no debe aparecer en la escena diaria. Lo prueba la Task 2.
3. **Capa enteramente NaN** (día nublado que pasó como OK): el resumen no debe romper ni dar `nan` en JSON. Debe quedar `"resumen": null`; JSON no admite NaN. Lo prueba la Task 3.
4. **Variables de conteo o fecha y sargazo con valores negativos de FAI:** NEAREST no debe inventar valores. Los percentiles deben calcularse sobre los valores con su signo. Lo prueban las Tasks 1 y 3.
5. **`subir-web` interrumpido a mitad:** `ultimo.json` se sube al final y el mes anterior se borra después, para que el sitio nunca apunte a archivos que no existen. Lo prueba la Task 4.

---

### Task 1: Valor exacto en el nivel completo y `chl_oc2f`

**Files:**
- Modify: `oceanos/web.py`. Cambiar `VARIABLES` y `web_cog`, y actualizar el docstring del módulo: "el nivel completo con vecino más cercano y las overviews de las continuas con promedio".
- Test: `tests/test_web.py`

**Interfaces:**
- Produces: `web_cog(source: Path, target: Path) -> int`, con la misma firma. Ahora escribe el nivel completo con `RESAMPLING=NEAREST` siempre y `OVERVIEW_RESAMPLING` en `AVERAGE` (continuas) o `NEAREST` (discretas).
- Produces: `VARIABLES` incluye `'chl_oc2f'`.

- [ ] **Step 1: Write the failing tests** (en `WebTests`)

```python
def test_full_resolution_keeps_oceanos_values(self):
    manifest = export(self.cat, AOI)
    chl = next(l for l in manifest['capas'] if l['variable'] == 'chl_oc3')
    source = gdal.Open(str(self.storage/'superimagen/calidad_agua/fajardo_culebra/S2/mensual/2026-09/media_ponderada/chl_oc3.tif')).ReadAsArray()
    web = gdal.Open(str(self.storage/'web'/chl['ruta'])).ReadAsArray()
    valid = web[np.isfinite(web)]
    self.assertGreater(valid.size, 0)
    self.assertTrue(np.isin(valid, source[np.isfinite(source)]).all())

def test_landsat_oc2_is_published(self):
    from oceanos.web import selected, VARIABLES
    self.assertTrue(selected('chl_oc2f', VARIABLES))
```

- [ ] **Step 2: Run them and verify they fail**

Run: `env PYTHONPATH=.:tests ~/.local/bin/micromamba run -p ~/micromamba/envs/acolite python -m unittest tests.test_web -v`

Expected: FAIL in both. In the first, `isin` is False because AVERAGE mixes values; in the second, `chl_oc2f` is not selected.

- [ ] **Step 3: Implement.** Add `'chl_oc2f'` to `VARIABLES`. In `web_cog`, use `RESAMPLING=NEAREST` and `OVERVIEW_RESAMPLING=AVERAGE` when `discrete` is False, and `NEAREST` in both when it is True.

- [ ] **Step 4: Run the full suite.** Expected: everything PASS. The existing test `selected('chl_oc2f', ('chl_oc2',))` is still False, because that match is exact.

- [ ] **Step 5: Commit**

```bash
git add oceanos/web.py tests/test_web.py
git commit -m "web: nivel completo con vecino más cercano (valor exacto de OCEANOS) y chl_oc2f de Landsat"
```

---

### Task 2: Escenas diarias de calidad de agua y `escena_origen` del sargazo

**Files:**
- Modify: `oceanos/web.py`
- Modify: `oceanos/cli.py`, in the `web` branch near line 604: pass `configs=load_profiles(args)`.
- Test: `tests/test_web_diario.py` (new). It reuses `StorageCase`, `config_for`, `ZONE`, `SHAPE` and `full` from `test_superimagen`.

**Interfaces:**
- Consumes: `componer.write_monthly(storage, config, zone, members, method, target) -> int`, `Catalog.products(aoi, zone, sensor, first, last) -> list[dict]` and `escenas.SENSOR_TAG`.
- Produces:
  - `DAILY_VARIABLES`: `VARIABLES` without `'fai'` and `'ndvi'`.
  - `daily_scenes(catalog, config, month) -> list[tuple[str, str, str, Path, list[str]]]`, which returns `(zona, sensor, fecha, carpeta_utm, escenas)` for each zone and day with OK products of the `config['family']` sensor. It writes into `catalog.storage/'web'/'.trabajo'/<zona>/<sensor>/<fecha>` with `write_monthly(..., 'media_ponderada', carpeta)`.
  - `export(catalog, aoi, month=None, method=DEFAULT_METHOD, rrs=False, configs=())`: with `configs`, it adds layers of type `'escena_diaria'`. Their path is `<mes>/<zona>/<sensor>/escena_diaria/<fecha>/<variable>.tif`, with `metodo` set to `'media_ponderada'` and `escenas` holding the products of that day. It deletes `.trabajo` at the end, even after an error (`try/finally`).
  - Every `sargazo_diario` layer now publishes `fai` and also `escena_origen` when the file exists. `escena_origen` is discrete, so it uses NEAREST.

- [ ] **Step 1: Write the failing tests**

```python
class DailyWebTests(StorageCase):
    def test_daily_scene_is_masked_merged_and_exported(self):
        from oceanos.web import export
        config = config_for('2025-12-01', '2026-01-01')
        half = full(0.001); half[:, 3:] = np.nan          # escena A sin glint válido en la mitad derecha
        cirrus = np.zeros(SHAPE, bool); cirrus[0, 0] = True
        self.product('19QGV', '2025-12-16', {'chl_oc3': full(10.0), 'Rrs_665': full(1.0)}, half, flags={1: cirrus})
        self.product('19QFV', '2025-12-16', {'chl_oc3': full(20.0)}, 0.003)
        # Hace falta un compuesto mensual para que haya mes que publicar
        from oceanos import componer
        search = self.cat.search_start('CDSE', config, 1); self.cat.search_finish(search, 'OK', {'count': 0})
        componer.update(self.cat, config, [ZONE], today='2026-01-05')
        manifest = export(self.cat, 'water2coast_v1', configs=[config])
        daily = [l for l in manifest['capas'] if l['tipo'] == 'escena_diaria']
        self.assertEqual({(l['periodo'], l['variable']) for l in daily}, {('2025-12-16', 'chl_oc3')})  # sin Rrs
        layer = daily[0]
        self.assertEqual(layer['ruta'], f'2025-12/{ZONE}/S2/escena_diaria/2025-12-16/chl_oc3.tif')
        self.assertEqual(len(layer['escenas']), 2)
        values = gdal.Open(str(self.storage/'web'/layer['ruta'])).ReadAsArray()
        finite = set(np.unique(values[np.isfinite(values)]).tolist())
        self.assertEqual(finite, {10.0, 20.0})            # una escena por píxel, sin promediar
        self.assertFalse((self.storage/'web'/'.trabajo').exists())

    def test_without_configs_there_are_no_daily_layers(self):
        ...  # mismo montaje; export(...) sin configs → ninguna capa 'escena_diaria'
```

In `test_web.py`, extend the fixture: also write `escena_origen.tif` (Int32, nodata 0, all 7) in the sargassum folder. Add this assertion to the first test:

```python
self.assertIn(('sargazo_diario', 'escena_origen'), layers)
```

The existing set assertion is updated to include it.

- [ ] **Step 2: Run them and verify they fail.** `python -m unittest tests.test_web tests.test_web_diario -v`. Expected: FAIL. The cause is `TypeError` from the unexpected `configs` argument, plus the set without `escena_origen`.

- [ ] **Step 3: Implement** `DAILY_VARIABLES`, `daily_scenes` and the `configs` parameter in `export` as described in Interfaces.
  - Group the output of `catalog.products(aoi, zone, SENSOR_TAG[family], month+'-01', componer.last_day(month))` by `fecha`.
  - Convert to COG only the files that `selected(stem, DAILY_VARIABLES)` accepts.
  - The CLI passes `load_profiles(args)`. With `--sensor`, only that sensor is published, as today.

- [ ] **Step 4: Run the full suite.** Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add oceanos/web.py oceanos/cli.py tests/test_web.py tests/test_web_diario.py
git commit -m "web: escenas diarias de calidad de agua (enmascaradas y unidas por día) y escena_origen del sargazo"
```

---

### Task 3: Resúmenes por capa y días con imagen

**Files:**
- Modify: `oceanos/web.py`
- Test: `tests/test_web.py`

**Interfaces:**
- Produces:
  - `summary(path: Path) -> dict | None`, which returns `{'mediana', 'p10', 'p90', 'p99', 'maximo', 'n_validos'}`. Values are rounded to 6 significant digits and `n_validos` is an int. It returns `None` when there are no finite values. It reads the UTM source file whole with numpy and ignores NaN.
  - In `export`:
    - each layer whose variable is not in `COUNTS` and is not `escena_origen` gets `'resumen': summary(origen)`; the rest get `'resumen': None`;
    - the manifest gets `'dias': {'<zona>/<sensor>': ['AAAA-MM-DD', ...]}`, with the dates that have OK products in the month for every zone/sensor in `zonas_sensores`;
    - the manifest gets `'version': 2`.

- [ ] **Step 1: Write the failing tests**

```python
def test_layer_summaries_and_days(self):
    manifest = export(self.cat, AOI)
    chl = next(l for l in manifest['capas'] if l['variable'] == 'chl_oc3')
    source = gdal.Open(str(self.storage/'superimagen/calidad_agua/fajardo_culebra/S2/mensual/2026-09/media_ponderada/chl_oc3.tif')).ReadAsArray()
    valid = source[np.isfinite(source)]
    self.assertAlmostEqual(chl['resumen']['mediana'], float(np.median(valid)), 5)
    self.assertAlmostEqual(chl['resumen']['p90'], float(np.percentile(valid, 90)), 5)
    self.assertEqual(chl['resumen']['n_validos'], 500*600)
    counts = next(l for l in manifest['capas'] if l['variable'] == 'n_observaciones')
    self.assertIsNone(counts['resumen'])
    self.assertEqual(manifest['dias'], {'fajardo_culebra/S2': ['2026-09-20']})
    self.assertEqual(manifest['version'], 2)

def test_all_nan_layer_has_null_summary(self):
    from oceanos.web import summary
    path = Path(self.temp.name)/'vacio.tif'
    write_cog(path, [np.full((600, 600), np.nan, np.float32)], GRID)
    self.assertIsNone(summary(path))
    json.dumps({'r': summary(path)}, allow_nan=False)   # no lanza
```

Add a sargassum case with negative FAI:

```python
summary(path_with([-0.02, -0.01, 0.03]))['mediana'] == -0.01
```

- [ ] **Step 2: Run them and verify they fail.** Expected: FAIL with `KeyError: 'resumen'`.

- [ ] **Step 3: Implement.** Write `summary` and add the fields in `export`. `ultimo.json` is written with `allow_nan=False`.

- [ ] **Step 4: Run the full suite.** Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add oceanos/web.py tests/test_web.py
git commit -m "web: resumen por capa (mediana, p10–p99, máximo) y días con imagen en ultimo.json v2"
```

---

### Task 4: `oceanos subir-web`

**Files:**
- Create: `oceanos/subir_web.py`
- Modify: `oceanos/cli.py`. Add the `subir-web` command next to `subir` and its branch in `main`.
- Modify: `docs/04_operacion.md`. Add a row to the commands table, and document the `web` changes: daily scenes, summaries and NEAREST.
- Modify: `README.md`. Add the alias or quick example next to `oceanos web`.
- Test: `tests/test_subir_web.py`

**Interfaces:**
- Consumes: `subir.s3_client(profile, region)`.
- Produces: `upload_web(storage: Path, bucket: str, client, prefix: str = 'datos/') -> dict`, which returns `{'subidos': int, 'omitidos': int, 'borrados': int, 'bytes': int}`.
  - **Order:**
    1. Every file under `storage/web/<mes>/`. The key is `prefix + ruta`. Use `ContentType='image/tiff'` and `CacheControl='public, max-age=31536000, immutable'`.
    2. Then `ultimo.json`, with `ContentType='application/json; charset=utf-8'` and `CacheControl='public, max-age=300'`.
    3. Last, delete every object under `prefix` that is not local, in batches of 1000 with `delete_objects`.
  - **Skip:** a COG is skipped when it already exists with the same `ContentLength`, according to `list_objects_v2` under the prefix and paginated.
  - **Validation:** raises `ValueError` if `storage/web/ultimo.json` does not exist, or if any `ruta` in the manifest does not exist locally.

- [ ] **Step 1: Write the failing tests**

Use a `FakeS3` of your own: `upload_file`, `list_objects_v2` (`Contents` with `Key` and `Size`, no pagination), and `delete_objects`, which records the order of calls in `self.log`.

```python
def test_uploads_month_then_manifest_then_deletes_old(self):
    # storage/web/2026-09/z/S2/mensual/chl.tif + ultimo.json (con esa ruta); en S3 ya está datos/2026-08/viejo.tif
    result = upload_web(storage, 'oceanos-web', fake)
    self.assertEqual([k for op, k in fake.log], ['datos/2026-09/z/S2/mensual/chl.tif', 'datos/ultimo.json', 'datos/2026-08/viejo.tif'])
    self.assertEqual(fake.log[-1][0], 'delete')
    self.assertEqual(fake.extra['datos/ultimo.json']['CacheControl'], 'public, max-age=300')
    self.assertEqual(fake.extra['datos/2026-09/z/S2/mensual/chl.tif']['ContentType'], 'image/tiff')
    self.assertEqual(result['borrados'], 1)

def test_same_size_cog_is_skipped(self): ...      # segunda corrida → subidos == 1 (solo ultimo.json), omitidos == 1
def test_missing_layer_file_aborts_before_upload(self): ...   # ruta del manifiesto sin archivo → ValueError y fake.log == []
```

- [ ] **Step 2: Run them and verify they fail.** Expected: `ModuleNotFoundError: oceanos.subir_web`.

- [ ] **Step 3: Implement** `upload_web` and the CLI command.
  - Arguments: `--bucket`, defaulting to `$OCEANOS_WEB_BUCKET` or `oceanos-web`; `--perfil-aws`; `--region`. The last two use the same defaults as `subir`.
  - Output: print one line with the counts and `size(bytes)`.
  - The help text says to run `oceanos web` first, and that credentials come from `aws login --profile oceanos`.

- [ ] **Step 4: Run the full suite.** Expected: PASS. Also check that `python -m oceanos subir-web -h` shows the help.

- [ ] **Step 5: Commit**

```bash
git add oceanos/subir_web.py oceanos/cli.py tests/test_subir_web.py docs/04_operacion.md README.md
git commit -m "subir-web: publica storage/web en el bucket oceanos-web (COG inmutables, ultimo.json al final, borra el mes anterior)"
```

---

### Task 5: Corrida real y medida (sin código nuevo)

Needs the external drive and AWS. Run it together with the user.

- [ ] **Step 1:** Mount the drive: `sudo mount -t drvfs E: /mnt/e`. The user runs this with `!`. Confirm that `storage` points to it, as `oceanos` expects.
- [ ] **Step 2:** `oceanos web`. Expected:
  - a line with layers and size, and `storage/web/ultimo.json` with `version: 2`;
  - `escena_diaria` layers for S2, Landsat and OLCI;
  - total size within the estimate of 4–5 GB. If it is much larger, report it to the user before uploading.
- [ ] **Step 3:** `aws login --profile oceanos`, run by the user. Then `oceanos subir-web`. Expected: `borrados` = 0 on the first run, and `aws s3 ls s3://oceanos-web/datos/ --profile oceanos` shows `ultimo.json` and the month.
- [ ] **Step 4:** Record in `~/projects/oceanos-web/docs/datos-reales.md`:
  - month, number of layers, real size per sensor;
  - Kd490 medians per zone;
  - the result of `2,3/mediana`.

  Plan 2 (homepage) uses these numbers for its depth axis and its test data.
