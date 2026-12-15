# Mes público e historial para expertos — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- El público ve siempre el último mes que el usuario publica.
- Los expertos ven todos los meses.
- Ahora se hace una demo con diciembre de 2025 y enero de 2026, de acceso libre, para que los expertos la aprueben.

**Architecture:** Los datos se separan en dos árboles bajo `datos/`.
- `historial/` tiene todos los meses: `historial/<mes>/manifiesto.json` y el índice `historial/meses.json`.
- `publico/` tiene solo el mes publicado (`publico/<mes>/` y `publico/ultimo.json`).

El exportador siempre escribe en el historial. `publicar --mes` copia un mes al árbol público, con enlaces duros en local y copia dentro de S3 en AWS. El sitio funciona en modo `publico` (portada y mapa del mes publicado) o `expertos` (mapa con todos los meses).
- En la demo solo `datos/publico/*` es legible (enero) y el sitio va en modo público. El historial (dic + ene) se sube pero queda privado (decisión del 15-12-2026).
- En la fase 2, CloudFront protege `datos/historial/*` con cookies firmadas que entrega una Lambda tras el inicio de sesión de Cognito, y el modo se decide en el navegador según la sesión.

**Tech Stack:** Python (exportador sobre OCEANOS, boto3), Astro + TypeScript (vitest), AWS S3 (perfil `oceanos`, us-east-2), bash. En la fase 2 se suman CloudFront, Cognito y Lambda.

**Spec:** este documento. Decisiones del usuario del 14-12-2026:
- Demo con dic-2025 y ene-2026.
- A futuro, una cuenta por experto (Cognito, solo invitados).
- El mes público es el que el usuario publica tras revisarlo.
- La superimagen la ven todos.
- En esta demo no hay candados.

## Global Constraints

- **Ninguna acción en AWS ni `git push` sin aprobación del usuario en el momento.** Los scripts simulan por defecto y solo actúan con `--aplicar`.
- **`/mnt/e/storage` es de solo lectura.** No se detienen procesos ajenos: otra sesión escribe la fusión de 2026-09 y sube a `oceanos-archivo`.
- **Meses de la demo:** `2025-12` y `2026-01`, ambos con superimagen completa. El mes público de la demo es `2026-01`.
- **Lo público se limita a `datos/publico/*` en `oceanos-web` y al bucket `oceanos-web-previa`.** `datos/historial/` se sube pero queda privado hasta la fase 2.
  - No se concede `s3:ListBucket` a nadie.
  - `sitio/` y `catalog/` siguen privados.
  - Se mantiene la regla que rechaza conexiones sin HTTPS.
- **La previa no se indexa:** `<meta name="robots" content="noindex, nofollow">` en todas las páginas y `robots.txt` con `Disallow: /`.
- **Textos en ES y EN** en `src/i18n/es.json` y `en.json`.
- **Las rutas `ruta` de cada manifiesto son relativas a la raíz de su árbol** (`<mes>/<zona>/...`). Así el mismo manifiesto sirve en `historial/` y en `publico/`.

## Review Focus

1. **Un enlace con `mes=` de un mes que no está en el historial**, o abierto en modo público, debe abrir el mes publicado con un aviso, no dejar el mapa en blanco. Lo cubre el Task 4.
2. **Cambiar de mes estando en la superimagen o en un día concreto:** si el mes nuevo no tiene `Fusion`, el visor pasa a S2 con aviso. El día se borra. Lo cubre el Task 5.
3. **`publicar` de un mes que ya es el público, o de uno que no está en el historial:** el primer caso no cambia nada; el segundo da un error claro sin tocar `publico/`. Lo cubre el Task 2.
4. **Una subida interrumpida** no puede dejar un `ultimo.json` o un `meses.json` que apunte a COG inexistentes. El orden es: COG del historial, manifiestos de mes, `meses.json`, copia pública y al final `publico/ultimo.json`. Lo cubre el Task 3.
5. **El costo de salida de un bucket legible:** de 30 GB en la demo a unos 200 GB con todo. Lo cubre la alarma de presupuesto del Task 7.

---

## Fase 1: demo (ahora)

### Task 1: El exportador escribe en el historial

**Files:**
- Modify: `exportador/exportar.py` (`publish`, `export`; funciones nuevas `indice`)
- Modify: `exportador/__main__.py`
- Test: `tests/test_exportar.py`

**Interfaces:**
- Produces:
  - `export(...)` escribe `salida/historial/<mes>/` (COG) y `salida/historial/<mes>/manifiesto.json`, con `ruta` relativa a `historial/`.
    - No borra otros meses.
    - Reemplaza solo `historial/<mes>` si ya existía, construyéndolo en `historial/<mes>.parcial` y renombrándolo al final, como hoy.
  - `indice(salida) -> dict` escribe `salida/historial/meses.json`: `{"version": 1, "meses": [{"mes": "AAAA-MM", "sensores": ["S2", ...]}]}`, del mes más reciente al más antiguo. Se llama al final de cada `export`.
  - `export` ya no escribe `ultimo.json`. Eso es tarea de `publicar` (Task 2).

- [ ] **Step 1: Tests que fallan:**
  - `test_exporta_al_historial_sin_borrar_otros`: con `historial/2025-12/` presente, exportar `2026-01` deja los dos, y `meses.json["meses"]` lista `2026-01` y luego `2025-12`.
  - `test_reexportar_reemplaza_solo_ese_mes`: exportar `2026-01` dos veces deja un solo `historial/2026-01/` con el contenido nuevo, y el índice lo lista una sola vez.
  - `test_rutas_relativas_al_arbol`: toda `ruta` del manifiesto empieza por `2026-01/`.
  - `test_export_no_escribe_ultimo`: tras exportar no existe `salida/ultimo.json` ni `salida/publico/`.
- [ ] **Step 2: Correr y verificar que fallan.** Run: `env PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=.:tests:$HOME/projects/oceanos:$HOME/projects/oceanos/tests micromamba run -n acolite python -m unittest tests.test_exportar -v`.
- [ ] **Step 3: Implementar.** Ajustar los tests existentes que esperaban `ultimo.json` o el borrado de meses, y los docstrings del módulo y de `export`.
- [ ] **Step 4: Correr la suite de Python completa.** Expected: OK.
- [ ] **Step 5: Commit** «Exportador: todos los meses en historial/ con meses.json».

### Task 2: Publicar un mes y vistas por mes

**Files:**
- Create: `exportador/publicar.py`
- Modify: `exportador/vistas.py` (`vistas(salida, mes, lado=LADO)`)
- Modify: `exportador/__main__.py` (comandos `publicar --mes`, `vistas --mes`)
- Test: `tests/test_publicar.py`, `tests/test_vistas.py`

**Interfaces:**
- Consumes: el árbol `historial/` del Task 1.
- Produces:
  - `vistas(salida, mes, lado=LADO)` pinta en `historial/<mes>/vistas/` y añade `vistas` a `historial/<mes>/manifiesto.json`.
  - `publicar(salida, mes) -> dict`:
    1. Crea `publico/<mes>/` con enlaces duros (`os.link`) a los archivos de `historial/<mes>/`.
    2. Escribe `publico/ultimo.json` (copia del manifiesto) con `.tmp` y un renombrado.
    3. Después borra el mes público anterior.
    4. Devuelve `{"mes": ..., "anterior": ... | None}`.
    - Si `historial/<mes>/manifiesto.json` no existe: `ValueError` sin tocar `publico/`.
    - Si ya es el mes público: no cambia nada.

- [ ] **Step 1: Tests:**
  - `test_publicar_crea_arbol_publico`: `publico/ultimo.json["mes"] == "2026-01"`, y `os.stat` del COG público tiene el mismo `st_ino` que el del historial.
  - `test_publicar_reemplaza_el_anterior`: publicar `2025-12` y luego `2026-01` deja solo `publico/2026-01/`.
  - `test_publicar_mes_inexistente`: lanza `ValueError` y `publico/` queda igual.
  - `test_publicar_mismo_mes_no_cambia`: los `mtime` no cambian.
  - `test_vistas_de_un_mes`: `vistas(salida, '2025-12')` añade `vistas` solo al manifiesto de 2025-12.
- [ ] **Step 2: Correr y verificar que fallan.**
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr la suite de Python.** Expected: OK.
- [ ] **Step 5: Commit** «Exportador: publicar un mes y vistas por mes».

### Task 3: Subir los dos árboles

**Files:**
- Modify: `exportador/subir.py`
- Test: `tests/test_subir.py`

**Interfaces:**
- Consumes: `historial/meses.json`, `historial/<mes>/manifiesto.json`, `publico/ultimo.json`.
- Produces: `upload_web(salida, bucket, client, prefix='datos/')`, que en este orden:
  1. Sube los COG y las vistas del historial que falten o cambien de tamaño.
  2. Sube los `historial/<mes>/manifiesto.json`.
  3. Sube `historial/meses.json`.
  4. Para `publico/<mes>/`, copia dentro de S3 (`copy_object`) desde `historial/<mes>/`, sin volver a subir.
  5. Sube `publico/ultimo.json`.
  6. Borra lo remoto que ya no está en local, en cada árbol.
  - Los manifiestos llevan `MANIFEST_ARGS` (5 minutos de caché).

- [ ] **Step 1: Tests:**
  - `test_orden_seguro`: la última clave escrita es `datos/publico/ultimo.json`, la anterior es una copia pública, y antes van `historial/meses.json` y los manifiestos. Ningún COG del historial se escribe después de un manifiesto.
  - `test_publico_por_copia`: los COG de `publico/` se escriben con `copy_object`, no con `upload_file`.
  - `test_borra_mes_publico_anterior`: un `datos/publico/2025-12/...` remoto se borra si el público local es `2026-01`.
  - `test_falta_un_archivo_aborta`: falta un COG de cualquier mes del historial → ValueError antes de escribir nada.
  - `test_sin_historial_aborta`: un `datos-locales/web` con la estructura vieja (solo `ultimo.json` y `2026-01/`) da un ValueError que dice cómo migrar.
- [ ] **Step 2: Correr y verificar que fallan.**
- [ ] **Step 3: Implementar.** La lista de rutas pasa a `rutas_arbol(salida, arbol)`.
- [ ] **Step 4: Correr la suite de Python.** Expected: OK.
- [ ] **Step 5: Commit** «Subir: historial y mes público, la copia pública dentro de S3».

### Task 4: El sitio lee los dos árboles

**Files:**
- Modify: `src/config.ts` (`MODO`)
- Modify: `src/datos/tipos.ts` (`IndiceMeses`)
- Modify: `src/visor/fuente-datos.ts`, `src/scripts/mes.ts`
- Modify: `src/visor/estado.ts` (campo `mes`)
- Modify: `integraciones/datos-locales.mjs` (sin cambios si ya sirve toda la carpeta; verificar)
- Test: `tests/sitio/datos.test.ts`, `tests/sitio/visor.test.ts`

**Interfaces:**
- Produces:
  - `MODO: 'publico' | 'expertos'` en `src/config.ts`. Sale de `import.meta.env.PUBLIC_MODO`, que por defecto es `'publico'`. En la fase 2 pasará a decidirse en el navegador; dejar una función `modo(): 'publico' | 'expertos'` para no tocar a quien la usa.
  - `type IndiceMeses = { version: 1; meses: { mes: string; sensores: Sensor[] }[] }`.
  - `FuenteDatos`:
    - `publicado(): Promise<Manifiesto>` lee `publico/ultimo.json`. Lo usan la portada (`mes.ts`) y el visor en modo público.
    - `meses(): Promise<IndiceMeses | null>` lee `historial/meses.json` solo en modo `expertos`; en modo público, o si responde 403/404, devuelve `null`.
    - `manifiesto(mes?: string): Promise<Manifiesto>`. En modo `expertos` con `mes`, lee `historial/<mes>/manifiesto.json`; si no, `publicado()`.
    - `url(capa)` antepone el árbol del manifiesto cargado (`publico/` o `historial/`).
  - `Estado.mes?: string` se lee de `mes=` si cumple `^\d{4}-\d{2}$` y se escribe solo si no es el mes publicado.
  - `mesValido(indice: IndiceMeses | null, publicado: string, mes?: string): { mes: string; aviso: boolean }`.

- [ ] **Step 1: Tests (vitest):**
  - Estado: se lee `mes=2025-12`; se ignoran `mes=2025-3` y `mes=x`; al escribir el estado con el mes publicado no aparece `mes=`.
  - `mesValido`:
    - Con un índice de `2026-01` y `2025-12`, publicado `2026-01`, pedir `2025-12` da `{mes:'2025-12', aviso:false}`.
    - Pedir `2024-01` da `{mes:'2026-01', aviso:true}`.
    - Con índice `null` y pedido `2025-12` da `{mes:'2026-01', aviso:true}`.
  - Fuente, con `fetch` simulado:
    - En modo público, `meses()` devuelve `null` sin pedir nada.
    - En modo expertos con un 403 devuelve `null`.
    - `manifiesto('2025-12')` pide `.../historial/2025-12/manifiesto.json`.
    - `url()` de una capa del historial empieza por `.../historial/2025-12/`.
- [ ] **Step 2: Correr `npx vitest run` y verificar que fallan.**
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Verificar.** `npx vitest run` y `npx astro check` pasan.
- [ ] **Step 5: Commit** «Sitio: mes publicado e historial».

### Task 5: Línea de tiempo con meses

**Files:**
- Modify: `src/visor/visor.ts` (`pintarTiempo`, carga inicial, cambio de mes)
- Modify: `src/styles/visor.css`
- Modify: `src/i18n/es.json`, `src/i18n/en.json`
- Test: `tests/sitio/visor.test.ts`

**Interfaces:**
- Consumes: `meses()`, `manifiesto(mes)`, `mesValido`, `Estado.mes` (Task 4).
- Produces: `mesesLinea(indice: IndiceMeses, actual: string, n = 6): string[]`. Devuelve hasta `n` meses del índice que terminan en `actual`, del más antiguo al más reciente; si no alcanzan hacia atrás, completa hacia adelante.

- [ ] **Step 1: Tests:**
  - `mesesLinea` con 21 meses y `actual='2026-01'` da `['2025-08', …, '2026-01']`.
  - Con `actual='2025-02'` da `['2025-01', …, '2025-06']`.
  - Con `['2026-01','2025-12']` y `actual='2026-01'` da `['2025-12','2026-01']`.
- [ ] **Step 2: Correr y verificar que fallan.**
- [ ] **Step 3: Implementar:**
  - **Con índice (modo expertos):**
    - Los meses son botones, con flechas ‹ › si hay más de 6, y `aria-current="true"` en el actual.
    - Al elegir un mes, carga su manifiesto y borra `estado.dia`.
    - Si el sensor no está en los `sensores` del mes, pasa a `S2` y muestra el aviso `mapa.sin_sensor_mes`.
    - Mantiene zona, familia y vista.
  - **Sin índice (modo público):** quedan los candados de los 5 meses anteriores. El texto `mapa.mes_bloqueado` pasa a «Meses anteriores: acceso para expertos» / «Earlier months: expert access».
  - **Textos:**
    - Claves nuevas: `mapa.mes_anterior` / `mapa.mes_siguiente` («Mes anterior» / «Previous month») y `mapa.sin_sensor_mes` («{sensor} no tiene datos en {mes}; se muestra Sentinel-2» / «{sensor} has no data in {mes}; showing Sentinel-2»).
    - `mapa.ultimo_mes` pasa a «mes publicado» / «published month».
- [ ] **Step 4: Verificar con Playwright** sobre la salida local con los dos meses, sin errores en la consola:
  - En modo `expertos` (`PUBLIC_MODO=expertos npx astro dev`), cambiar entre 2026-01 y 2025-12 con la superimagen y con un día elegido.
  - Abrir `mes=2024-01`: carga 2026-01 y muestra el aviso.
  - En modo público, los candados siguen y no se pide `historial/meses.json`.
- [ ] **Step 5: Commit** «Visor: meses del historial en modo expertos».

### Task 6: Compilación de previa

**Files:**
- Modify: `src/layouts/Base.astro` (meta robots)
- Create: `scripts/robots-previa.txt` (`User-agent: *` y `Disallow: /`)

**Interfaces:**
- Produces: con `PUBLIC_PREVIA=1`, cada página lleva `<meta name="robots" content="noindex, nofollow">`.

- [ ] **Step 1: Comprobar que hoy falla.** `PUBLIC_PREVIA=1 npx astro build && grep -rL noindex dist --include=index.html` debe salir vacío; hoy lista páginas.
- [ ] **Step 2: Implementar.**
- [ ] **Step 3: Verificar.** La comprobación anterior sale vacía, y `npx astro build && grep -rl noindex dist` no encuentra nada.
- [ ] **Step 4: Commit** «Previa: no indexar».

### Task 7: Script de la previa en AWS (simula por defecto, reversible)

**Files:**
- Create: `scripts/previa.sh`
- Create: `infra/previa-datos-politica.json`, `infra/previa-cors.json`
- Modify: `infra/README.md` (sección «Previa para expertos»)
- Modify: `.gitignore` (`infra/.politica-anterior.json`)

**Interfaces:**
- Produces: `scripts/previa.sh [--aplicar] [--retirar]`. Sin `--aplicar` solo imprime los comandos. Con `--aplicar` hace lo siguiente:
  1. **Guarda la política actual** de `oceanos-web` en `infra/.politica-anterior.json`.
  2. **Bloqueo de acceso público de `oceanos-web`:** `BlockPublicPolicy=false` y `RestrictPublicBuckets=false`; las ACL siguen bloqueadas. Si la cuenta tiene bloqueo propio (`s3control get-public-access-block`), se detiene y lo explica.
  3. **Política de `oceanos-web`:** la regla actual de denegar sin HTTPS, más `s3:GetObject` para `*` sobre `arn:aws:s3:::oceanos-web/datos/*`.
  4. **CORS:** `GET` y `HEAD` desde `*`, `AllowedHeaders: ["Range"]`, `ExposeHeaders: ["Content-Range","Content-Length","ETag","Accept-Ranges"]` y `MaxAgeSeconds: 3600`.
  5. **Bucket `oceanos-web-previa`** en us-east-2:
     - Hosting web con `index.html`, y `404.html` como error. Política pública de `s3:GetObject`.
     - Compila con `PUBLIC_PREVIA=1 PUBLIC_MODO=expertos PUBLIC_DATOS_URL=https://oceanos-web.s3.us-east-2.amazonaws.com/datos/`.
     - Sincroniza `dist/` más `robots.txt` con `--delete`.
  6. **Alarma de presupuesto** de 20 USD/mes, al correo que dé el usuario.
  7. **Imprime** `http://oceanos-web-previa.s3-website.us-east-2.amazonaws.com/es/`.

  `--retirar` deshace los pasos 2 a 5: restaura la política guardada, vuelve a bloquear el acceso público, quita CORS y vacía y borra el bucket de la previa.

- [ ] **Step 1: Simular.** En la salida de `scripts/previa.sh`, ninguna regla da `s3:ListBucket` y el único `Resource` público de `oceanos-web` es `datos/*`.
- [ ] **Step 2: Validar los JSON** con `python -m json.tool`.
- [ ] **Step 3: Documentar en `infra/README.md`:**
  - Qué queda público y por qué.
  - Cómo retirar la previa.
  - Que antes de la fase 2 se corre `--retirar`, porque la política de la pila reemplaza la del bucket.
- [ ] **Step 4: Commit** «Previa para expertos: script reversible de S3».

### Task 8: Ejecución de la demo (⚠ = pedir aprobación antes)

- [ ] **Step 1: Respaldar y exportar.**
  - Mover `datos-locales/web` a `datos-locales/web-2026-01-respaldo`.
  - Exportar `2025-12` y `2026-01` (unos 40 minutos cada uno):
    ```bash
    env PYTHONPATH=.:$HOME/projects/oceanos micromamba run -n acolite python -u -m exportador exportar --storage /mnt/e/storage --salida datos-locales/web --mes <AAAA-MM>
    ```
  - Luego `exportador vistas --mes <AAAA-MM>` para cada uno, y `exportador publicar --mes 2026-01`.
- [ ] **Step 2: Revisar en local.**
  - En modo público: portada y mapa de enero.
  - En modo expertos: los dos meses, con la superimagen.
  - Un píxel por sensor en 2025-12 coincide con el COG original de `/mnt/e/storage`.
- [ ] **Step 3: ⚠ Subir.** `exportador subir`.
  - Unos 30 GB.
  - Borra del bucket la estructura anterior (`datos/2026-09/`, `datos/ultimo.json`).
- [ ] **Step 4: ⚠ Abrir la previa.** Correr `scripts/previa.sh`, revisar la simulación con el usuario y después `scripts/previa.sh --aplicar`.
- [ ] **Step 5: Verificar desde fuera:**
  - `curl -sI -r 0-99 https://oceanos-web.s3.us-east-2.amazonaws.com/datos/publico/ultimo.json` responde 206.
  - `curl -sI https://oceanos-web.s3.us-east-2.amazonaws.com/` responde 403.
  - La cabecera CORS aparece con `Origin` de la previa.
  - Playwright sobre la URL: portada, álbum, mapa de enero con la superimagen y mapa de diciembre.
- [ ] **Step 6: Entregar** la URL para los expertos y anotar en `infra/README.md` la fecha y lo que quedó público.

---

## Fase 2: después de la aprobación (plan aparte)

Requisitos: CloudFront desbloqueado (caso de AWS Support, cuenta 811597948516) y el visto bueno de los expertos. Se escribirá su propio plan. Este es el esquema:

1. **Cerrar la demo.** `scripts/previa.sh --retirar` y crear la pila `w2c-sitio`.
2. **Proteger el historial en CloudFront.** Comportamiento `datos/historial/*` con `TrustedKeyGroups` (cookies firmadas). `datos/publico/*` y el sitio quedan abiertos.
3. **Cuentas de expertos con Cognito.**
   - User pool con registro cerrado: el administrador invita por correo. Inicio de sesión administrado.
   - Lambda `firmar`, detrás de CloudFront en `/api/*`, que valida el token de Cognito y entrega las cookies firmadas por 12 horas.
   - La clave privada va en Secrets Manager.
4. **Sitio.**
   - `modo()` pasa a decidirse en el navegador: `expertos` si `historial/meses.json` responde 200.
   - Botón «Entrar como experto» en lugar de los candados, y salir.
5. **Historial completo.** Exportar los 19 meses restantes al historial (unas 12 horas y unos 170 GB).
6. **Rutina mensual:** exportar el mes, revisarlo, `publicar --mes`, `subir` y comprobar.
7. **Pendiente menor:** con un error de red (no un 403) al leer `historial/meses.json`, el modo expertos pasa a público sin avisar.

## Costos estimados

| Concepto | Demo | Con todo el historial |
|---|---|---|
| S3 Standard | unos 30 GB, 0,7 USD/mes | unos 200 GB, 4,6 USD/mes |
| Copia del mes público | unos 15 GB, 0,35 USD/mes | igual |
| Salida de datos | menos de 1 USD/mes | menos de 1 USD/mes, más CloudFront |
| Cognito y Lambda | — | dentro del nivel gratuito para decenas de expertos |
