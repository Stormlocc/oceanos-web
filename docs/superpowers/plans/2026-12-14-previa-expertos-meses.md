# Previa para expertos con todos los meses — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar en AWS una previa del sitio con los 21 meses procesados (2025-01 a 2026-09) y la superimagen donde exista, para que los expertos la evalúen, sin inicio de sesión y sin esperar a CloudFront.

**Architecture:**
- **El exportador acumula meses.** Ya no borra los anteriores. Cada mes lleva su `AAAA-MM/manifiesto.json`, un índice `meses.json` los lista y `ultimo.json` es la copia del mes destacado, así que la portada no cambia.
- **El visor abre los meses anteriores.** Lee `meses.json` y cambia de mes cargando el manifiesto de ese mes. El mes va en el enlace (`mes=AAAA-MM`).
- **Hosting sin CloudFront:**
  - Los datos se leen desde el endpoint HTTPS de S3 de `oceanos-web`, con lectura pública solo en `datos/*` y CORS.
  - El sitio va en un bucket nuevo, `oceanos-web-previa`, con hosting web de S3.
  - Todo es reversible con un script.

**Tech Stack:** Python (exportador sobre OCEANOS, boto3), Astro + TypeScript (vitest), AWS S3 (perfil `oceanos`, us-east-2), bash.

**Spec:** este documento. Lo piden los mensajes del 14-12-2026: «desplegar los meses que ya tenemos, solo para que los expertos vean, así que aún no es necesario los candados de privacidad por esta vez; según su evaluación luego tendrán funcionalidad».

## Global Constraints

- **Ninguna acción en AWS sin aprobación.** Ni subir, ni cambiar una política, ni crear un bucket, ni hacer `git push` sin que el usuario lo apruebe en el momento. Los scripts simulan por defecto y solo actúan con `--aplicar`.
- **`/mnt/e/storage` es de solo lectura.** El exportador solo lee el catálogo y los COG.
- **No se detienen procesos ajenos.** Otra sesión escribe la fusión de 2026-09 y sube a `oceanos-archivo`.
- **Meses:** de 2025-01 a 2026-09. La superimagen está completa en 2025-12 y 2026-01; en 2026-09 está incompleta y se exporta sin ella hasta que el usuario diga.
- **Mes destacado** (portada y `ultimo.json`): **2026-01**, salvo que el usuario elija otro.
- **Lo público se limita a `datos/*` en `oceanos-web` y al bucket de la previa.**
  - No se concede `s3:ListBucket` a nadie.
  - `catalog/`, `sitio/` y `oceanos-archivo` siguen privados.
  - Se mantiene la regla que rechaza conexiones sin HTTPS.
- **La previa no se indexa:** `<meta name="robots" content="noindex">` en todas las páginas y `robots.txt` con `Disallow: /`.
- **Textos en ES y EN.** Toda clave nueva va en `src/i18n/es.json` y `en.json`, y el test de i18n ya lo exige.

## Review Focus

1. **Un enlace compartido con `mes=` de un mes que no está publicado** debe abrir el mes destacado con un aviso, no dejar el mapa en blanco. Lo cubre el Task 4.
2. **Cambiar de mes estando en la superimagen o en un día concreto:** si el mes nuevo no tiene `Fusion`, el visor pasa a S2 con el aviso de siempre. El día se borra, porque pertenece al mes anterior. Lo cubre el Task 5.
3. **Volver a correr el exportador con `--acumular` sobre un mes que ya existe** reemplaza solo ese mes; los demás y `meses.json` quedan coherentes. Lo cubre el Task 1.
4. **Una subida interrumpida** no puede dejar `ultimo.json` ni `meses.json` apuntando a COG que no están en S3. Por eso el orden es COG, después los manifiestos de mes, después `meses.json` y al final `ultimo.json`. Lo cubre el Task 3.
5. **El costo de salida de datos.** Un bucket legible puede descargarse entero muchas veces (unos 180 GB a 0,09 USD/GB). Lo cubre la alarma de presupuesto del Task 7.

---

### Task 1: El exportador acumula meses

**Files:**
- Modify: `exportador/exportar.py` (`publish`, `export`, y una función nueva `indice`)
- Modify: `exportador/__main__.py` (opciones `--acumular` y `--destacado`, y el comando nuevo `destacar`)
- Test: `tests/test_exportar.py`

**Interfaces:**
- Produces:
  - `publish(salida, staging, month, manifest, acumular=False, destacado=None)`
    - Siempre escribe `salida/<mes>/manifiesto.json`.
    - Con `acumular=False`, todo queda como hoy: borra los otros meses y escribe `ultimo.json`.
    - Con `acumular=True`, borra solo `salida/<mes>` y regenera `meses.json`. Copia el manifiesto a `ultimo.json` si `destacado` es `None` o es igual a `month`.
  - `indice(salida) -> dict`, que escribe `salida/meses.json` con `{"version": 1, "destacado": "AAAA-MM", "meses": [{"mes": "AAAA-MM", "sensores": ["S2", ...]}]}`.
    - Los meses van ordenados del más reciente al más antiguo.
    - `sensores` sale de los sensores con capas en el manifiesto del mes.
    - `destacado` es el `mes` de `ultimo.json`.
  - CLI:
    - `exportar --acumular [--destacado AAAA-MM]`
    - `destacar --mes AAAA-MM`, que copia `<mes>/manifiesto.json` a `ultimo.json` y regenera `meses.json` sin exportar nada.

- [ ] **Step 1: Escribir los tests que fallan** en `tests/test_exportar.py`:
  - `test_acumular_conserva_otros_meses`: con una salida que ya tiene `2025-12/` y su manifiesto, `publish(..., month='2026-01', acumular=True)` deja `2025-12/` intacto. Además, `meses.json["meses"]` es `[{"mes":"2026-01",...},{"mes":"2025-12",...}]`.
  - `test_acumular_reemplaza_el_mismo_mes`: publicar `2026-01` dos veces deja un solo `2026-01/` con el contenido nuevo, y `meses.json` lista el mes una sola vez.
  - `test_destacado_no_cambia_ultimo`: con `acumular=True, destacado='2026-01'`, publicar `2025-03` deja `ultimo.json["mes"] == "2026-01"`.
  - `test_sin_acumular_igual_que_antes`: sin `acumular`, los meses anteriores se borran, como hasta ahora. Además existe `2026-01/manifiesto.json`.
  - `test_destacar`: `destacar(salida, '2025-12')` deja `ultimo.json["mes"] == "2025-12"` y `meses.json["destacado"] == "2025-12"`.
- [ ] **Step 2: Correrlos y verificar que fallan.** Run: `env PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=.:tests:$HOME/projects/oceanos:$HOME/projects/oceanos/tests micromamba run -n acolite python -m unittest tests.test_exportar -v`. Expected: los 5 fallan (TypeError por `acumular`, o `indice`/`destacar` no definidos).
- [ ] **Step 3: Implementar** `publish`, `indice(salida)` y `destacar(salida, mes)` en `exportador/exportar.py`, y las opciones del CLI.
  - Todo JSON se escribe como `ultimo.json` hoy: a un `.tmp` y luego un renombrado.
  - El docstring de `export` y el de la línea 1 del módulo deben decir que con `--acumular` no se borran los meses.
- [ ] **Step 4: Correr la suite de Python completa.** Expected: OK.
- [ ] **Step 5: Commit** «Exportador: acumular meses con manifiesto por mes y meses.json».

### Task 2: Vistas por mes

**Files:**
- Modify: `exportador/vistas.py` (`vistas`)
- Modify: `exportador/__main__.py` (`vistas --mes`)
- Test: `tests/test_vistas.py`

**Interfaces:**
- Consumes: la estructura `salida/<mes>/manifiesto.json` del Task 1.
- Produces: `vistas(salida, lado=LADO, mes=None)`.
  - Con `mes`, lee y reescribe `salida/<mes>/manifiesto.json`. Si ese mes es el destacado, también reescribe `ultimo.json`.
  - Sin `mes`, se comporta como hoy, con el mes de `ultimo.json`.

- [ ] **Step 1: Test** `test_vistas_de_un_mes_no_destacado`: con `ultimo.json` de `2026-01` y `2025-12/manifiesto.json`, `vistas(salida, mes='2025-12')` añade `vistas` al manifiesto de 2025-12 y deja `ultimo.json` sin cambios, comparando bytes.
- [ ] **Step 2: Correr y verificar que falla.**
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr la suite de Python.** Expected: OK.
- [ ] **Step 5: Commit** «Vistas de cualquier mes publicado».

### Task 3: Subir todos los meses en orden seguro

**Files:**
- Modify: `exportador/subir.py` (`read_routes`, `upload_web`)
- Test: `tests/test_subir.py`

**Interfaces:**
- Consumes: `meses.json` y `<mes>/manifiesto.json` (Task 1).
- Produces:
  - `read_routes(salida) -> list[str]`: si existe `meses.json`, une las rutas de capas y vistas de todos los meses listados y les suma `<mes>/manifiesto.json`. Si no existe, se comporta como hoy.
  - `upload_web` sube en este orden:
    1. COG y vistas.
    2. Cada `<mes>/manifiesto.json`.
    3. `meses.json`.
    4. `ultimo.json`.
    5. Al final borra lo que ya no está en local, como hoy.
  - Los manifiestos y `meses.json` llevan `MANIFEST_ARGS` (caché de 5 minutos).

- [ ] **Step 1: Tests:**
  - `test_sube_varios_meses_en_orden`: con dos meses, las claves subidas en orden terminan en `[..., '2025-12/manifiesto.json', '2026-01/manifiesto.json', 'meses.json', 'ultimo.json']`, y ningún COG aparece después de un manifiesto.
  - `test_no_borra_meses_listados`: un COG remoto de `2025-12/` que está en local no se borra.
  - `test_falta_un_cog_de_otro_mes_aborta`: si falta un archivo de cualquier mes listado, hay ValueError antes de subir nada.
- [ ] **Step 2: Correr y verificar que fallan.**
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr la suite de Python.** Expected: OK, incluidos los 5 tests de subida que ya existían.
- [ ] **Step 5: Commit** «Subir: todos los meses publicados, manifiestos al final».

### Task 4: El sitio sabe qué meses hay

**Files:**
- Modify: `src/datos/tipos.ts` (tipo `IndiceMeses`)
- Modify: `src/visor/fuente-datos.ts` (`manifiesto(mes?)`, `meses()`)
- Modify: `src/visor/estado.ts` (campo `mes`, parámetro `mes`)
- Test: `tests/sitio/visor.test.ts`, `tests/sitio/datos.test.ts`

**Interfaces:**
- Produces:
  - `type IndiceMeses = { version: 1; destacado: string; meses: { mes: string; sensores: Sensor[] }[] }`.
  - `FuenteDatos.manifiesto(mes?: string): Promise<Manifiesto>`
    - Sin `mes`, o con el mes destacado, lee `ultimo.json`.
    - Con otro mes, lee `<mes>/manifiesto.json`.
    - Guarda en caché una promesa por mes.
  - `FuenteDatos.meses(): Promise<IndiceMeses>`: lee `meses.json`. Si responde 404, devuelve `{ version: 1, destacado: m.mes, meses: [{ mes: m.mes, sensores }] }` con el manifiesto de `ultimo.json`, para que el sitio siga funcionando con datos de un solo mes.
  - `Estado.mes?: string`: se lee de `mes=` si cumple `^\d{4}-\d{2}$` y se escribe solo si no es el destacado.
  - `mesValido(indice: IndiceMeses, mes?: string): { mes: string; aviso: boolean }`: devuelve el mes pedido si está en el índice. Si no, devuelve el destacado con `aviso: true`.

- [ ] **Step 1: Tests (vitest):**
  - estado:
    - `mes=2025-03` se lee.
    - `mes=2025-3` y `mes=x` se ignoran.
    - Al escribir el estado con el mes destacado no aparece `mes=`.
  - `mesValido`:
    - Con un índice de `2026-01` y `2025-12`, pedir `2025-12` devuelve `{mes:'2025-12', aviso:false}`.
    - Pedir `2024-01` devuelve `{mes:'2026-01', aviso:true}`.
    - Sin mes devuelve `{mes:'2026-01', aviso:false}`.
  - fuente:
    - Con `fetch` simulado, `meses()` ante un 404 devuelve el índice de un solo mes.
    - `manifiesto('2025-12')` pide `.../2025-12/manifiesto.json`.
- [ ] **Step 2: Correr `npx vitest run` y verificar que fallan.**
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr `npx vitest run` y `npx astro check`.** Expected: todo pasa, 0 errores.
- [ ] **Step 5: Commit** «Sitio: índice de meses y mes en el enlace».

### Task 5: La línea de tiempo abre los meses anteriores

**Files:**
- Modify: `src/visor/visor.ts` (`pintarTiempo`, carga inicial, cambio de mes)
- Modify: `src/styles/visor.css` (meses como botones)
- Modify: `src/i18n/es.json`, `src/i18n/en.json`
- Test: `tests/sitio/visor.test.ts`

**Interfaces:**
- Consumes: `FuenteDatos.meses()`, `manifiesto(mes)`, `mesValido`, `Estado.mes` (Task 4).
- Produces: `mesesLinea(indice: IndiceMeses, actual: string, n = 6): string[]`. Devuelve hasta `n` meses del índice que terminan en `actual`, del más antiguo al más reciente, para la tira de meses. Si `actual` es el más antiguo, completa hacia adelante.

- [ ] **Step 1: Tests:**
  - `mesesLinea` con los 21 meses y `actual='2026-01'` devuelve `['2025-08', ..., '2026-01']`.
  - Con `actual='2025-02'` devuelve `['2025-01', ..., '2025-06']`.
  - Con un índice de un solo mes devuelve solo ese.
- [ ] **Step 2: Correr y verificar que fallan.**
- [ ] **Step 3: Implementar:**
  - **La tira de meses:** `pintarTiempo` pinta botones para los meses de `mesesLinea` en lugar de los candados. Añade flechas ‹ › para recorrer los 21 meses. Marca el actual con `aria-current="true"`.
  - **Al elegir un mes:**
    1. Carga su manifiesto y borra `estado.dia`.
    2. Si `estado.sensor` no está en `indice.meses[i].sensores`, pasa a `S2` y muestra el aviso existente de combinación no disponible, con la clave nueva `mapa.sin_sensor_mes`.
    3. Mantiene zona, familia y vista.
  - **Textos:**
    - Quitar `mapa.mes_bloqueado` y el símbolo `i-candado` si queda sin uso. Volverán con el inicio de sesión, según la evaluación de los expertos.
    - `mapa.ultimo_mes` pasa a decir «mes destacado» / «featured month».
    - Claves nuevas: `mapa.mes_anterior` / `mapa.mes_siguiente` («Mes anterior» / «Previous month») y `mapa.sin_sensor_mes` («{sensor} no tiene datos en {mes}; se muestra Sentinel-2» / «{sensor} has no data in {mes}; showing Sentinel-2»).
- [ ] **Step 4: Verificación:**
  - `npx vitest run` y `npx astro check` pasan.
  - Con Playwright y la salida local con 2 o más meses:
    - Cambiar de 2026-01 a 2025-12 y a 2025-03, sin errores en la consola.
    - Abrir `/es/mapa/?s=Fusion&mes=2025-03`: muestra S2 y el aviso.
    - Abrir `mes=2024-01`: carga 2026-01 y muestra el aviso.
- [ ] **Step 5: Commit** «Visor: meses anteriores abiertos para la previa».

### Task 6: Compilación de previa (no indexar)

**Files:**
- Modify: `src/layouts/Base.astro` (meta robots)
- Create: `scripts/robots-previa.txt`
- Modify: `scripts/desplegar.sh` (o el script del Task 7 copia `robots.txt`)

**Interfaces:**
- Produces: si `PUBLIC_PREVIA=1` en tiempo de compilación, cada página lleva `<meta name="robots" content="noindex, nofollow">`. `robots-previa.txt` contiene `User-agent: *` y `Disallow: /`.

- [ ] **Step 1: Verificación primero.** `PUBLIC_PREVIA=1 npx astro build && grep -L 'noindex' dist/**/index.html` debe dar una lista vacía, y `npx astro build && grep -l noindex dist -r` tampoco debe encontrar nada. Hoy falla la primera.
- [ ] **Step 2: Implementar.**
- [ ] **Step 3: Repetir las dos comprobaciones.** Expected: las dos se cumplen.
- [ ] **Step 4: Commit** «Previa: no indexar».

### Task 7: Script de la previa en AWS (simula por defecto, reversible)

**Files:**
- Create: `scripts/previa.sh`
- Create: `infra/previa-datos-politica.json`, `infra/previa-cors.json`
- Modify: `infra/README.md` (sección «Previa para expertos»)

**Interfaces:**
- Produces: `scripts/previa.sh [--aplicar] [--retirar]`. Sin `--aplicar` solo imprime los comandos. Con `--aplicar` hace lo siguiente:
  1. **Bloqueo de acceso público de `oceanos-web`:** pasa `BlockPublicPolicy` y `RestrictPublicBuckets` a `false`. `BlockPublicAcls` e `IgnorePublicAcls` siguen en `true`.
  2. **Política de `oceanos-web`:** la regla actual de denegar sin HTTPS, más `s3:GetObject` para `*` sobre `arn:aws:s3:::oceanos-web/datos/*`. Antes lee la política actual y la guarda en `infra/.politica-anterior.json`, ignorado por git.
  3. **CORS de `oceanos-web`:** `GET` y `HEAD` desde cualquier origen, `AllowedHeaders: ["Range"]`, `ExposeHeaders: ["Content-Range","Content-Length","ETag","Accept-Ranges"]` y `MaxAgeSeconds: 3600`.
  4. **Bucket `oceanos-web-previa`:**
     - Se crea en us-east-2 con hosting web: `index.html`, y `404.html` como página de error.
     - Política pública de `s3:GetObject`.
     - Compila con `PUBLIC_PREVIA=1 PUBLIC_DATOS_URL=https://oceanos-web.s3.us-east-2.amazonaws.com/datos/` y sincroniza `dist/` y `robots.txt`.
  5. **Alarma de presupuesto** «oceanos-web previa» de 20 USD/mes, con aviso al correo que el usuario indique.
  6. **Al terminar** imprime la URL `http://oceanos-web-previa.s3-website.us-east-2.amazonaws.com/es/`.

  `--retirar` deshace lo anterior: restaura la política guardada, vuelve a bloquear el acceso público, quita CORS y vacía y borra `oceanos-web-previa`.

- [ ] **Step 1: Simular.** `scripts/previa.sh` muestra los 6 pasos sin tocar AWS. Comprobar en la salida que ninguna regla da `s3:ListBucket` y que `Resource` es solo `datos/*`.
- [ ] **Step 2: Validar los JSON.** `python -m json.tool` sobre los dos archivos.
- [ ] **Step 3: Documentar en `infra/README.md`:**
  - Qué queda público y por qué es temporal.
  - Cómo retirar la previa.
  - Que al llegar CloudFront se corre `--retirar` antes de crear la pila `w2c-sitio`, porque la política de la pila reemplaza la del bucket.
  - Que el sitio va por HTTP (el navegador mostrará «No seguro»). Si eso molesta, la alternativa es Amplify Hosting, que debe probarse antes porque la cuenta tiene CloudFront bloqueado.
- [ ] **Step 4: Commit** «Previa para expertos: script reversible de S3».

### Task 8: Ejecución (cada paso con aprobación del usuario)

No es código: es la secuencia operativa. El ejecutor pide aprobación antes de cada paso marcado con ⚠.

- [ ] **Step 1: Exportar los 21 meses en segundo plano.**
  - Con `--acumular --destacado 2026-01`, un mes tras otro, a `datos-locales/web`. Antes se mueve la carpeta actual a `datos-locales/web-2026-01-respaldo`.
  - Comando por mes: `env PYTHONPATH=.:$HOME/projects/oceanos micromamba run -n acolite python -u -m exportador exportar --storage /mnt/e/storage --salida datos-locales/web --mes <AAAA-MM> --acumular --destacado 2026-01`, seguido de `... exportador vistas --salida datos-locales/web --mes <AAAA-MM>`.
  - 2026-09 va al final y sin Fusion (`--sensor S2 Landsat OLCI`), salvo que el usuario confirme que la otra sesión terminó esa fusión.
  - **Tiempo:** de 25 a 40 minutos por mes, unas 12 horas en total.
  - **Disco:** se estiman 140 a 200 GB. Hay 839 GB libres.
- [ ] **Step 2: Revisar.**
  - `meses.json` tiene 21 meses y `destacado == "2026-01"`.
  - El sitio local cambia de mes, sin errores en la consola.
  - Un píxel por sensor en dos meses coincide con el COG original de `/mnt/e/storage`, como en la validación de enero.
- [ ] **Step 3: ⚠ Subir.** `python -m exportador subir`.
  - Sube de 140 a 200 GB.
  - Reemplaza septiembre en `oceanos-web/datos/` y borra lo que ya no está en local (los COG de septiembre exportados con la versión anterior).
  - **Tiempo:** depende de la conexión; a 50 Mb/s son unas 8 horas.
- [ ] **Step 4: ⚠ Abrir la previa.** `scripts/previa.sh` (simulación revisada con el usuario) y después `scripts/previa.sh --aplicar`.
- [ ] **Step 5: Verificar desde fuera:**
  - `curl -sI -r 0-99 https://oceanos-web.s3.us-east-2.amazonaws.com/datos/ultimo.json` responde 206.
  - Un COG con `-H "Origin: http://oceanos-web-previa.s3-website.us-east-2.amazonaws.com"` devuelve `Access-Control-Allow-Origin`.
  - `curl -sI https://oceanos-web.s3.us-east-2.amazonaws.com/` responde 403 (no se puede listar).
  - `curl -sI https://oceanos-web.s3.us-east-2.amazonaws.com/sitio/es/index.html` responde 403.
  - Playwright sobre la URL de la previa: la portada, el álbum, el mapa en 2026-01 con la superimagen y el mapa en 2025-03.
- [ ] **Step 6: Entregar** la URL al usuario para los expertos. Anotar en `infra/README.md` la fecha y lo que quedó público.

## Costos estimados

| Concepto | Estimación |
|---|---|
| Almacenamiento de 140 a 200 GB en S3 Standard | 3,2 a 4,6 USD/mes |
| Peticiones y salida por expertos navegando (de decenas a cientos de MB por sesión) | menos de 1 USD/mes |
| Peor caso: alguien descarga todo una vez | unos 18 USD; lo detecta la alarma del Task 7 |
