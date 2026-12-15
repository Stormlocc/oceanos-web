# Despliegue de Water2Coast

Todo vive en el bucket `oceanos-web` (cuenta del perfil `oceanos`, us-east-2), que crea la propia pila:

| Prefijo | Qué contiene | Quién lo sube |
|---|---|---|
| `datos/` | `ultimo.json`, los COG y las vistas del mes | `python -m exportador subir` |
| `sitio/` | el sitio compilado (`dist/`) | `scripts/desplegar.sh` |

Una sola distribución de CloudFront sirve ambos prefijos desde el mismo dominio. Por eso el sitio
se compila con la URL de datos por defecto (`/datos/`) y no necesita `PUBLIC_DATOS_URL`. El bucket
sigue privado; solo CloudFront lo lee, mediante Origin Access Control.

## Estado (15-12-2026)

- **Bucket `oceanos-web`:** creado el 09-12-2026. Es privado (sin acceso público), está cifrado con AES256 y queda
  fuera de la pila. Se creó sin política de bucket: el rechazo de conexiones sin HTTPS lo añade
  `scripts/previa.sh --aplicar`, o la pila.
- **Datos:** 2025-12 y 2026-01 en `datos/historial/` (privado) y 2026-01 en `datos/publico/`. Los de septiembre se borraron del bucket.
- **Previa abierta el 15-12-2026:** https://oceanos-web-previa.s3.us-east-2.amazonaws.com/es/. Es público solo
  `datos/publico/*` (enero de 2026) y el bucket `oceanos-web-previa`. Alarma de 20 USD/mes: `oceanos-web-previa`. Se cierra con
  `scripts/previa.sh --retirar`.
- **CloudFront: bloqueado.** AWS rechazó crear la distribución con este mensaje: "Your account must be verified before
  you can add new CloudFront resources". Hay que abrir un caso en AWS Support (cuenta 811597948516) y pegar ese
  mensaje. Mientras no se resuelva, el sitio solo tiene la dirección de la previa.

La plantilla ya no crea el bucket por defecto (`CrearBucket=no`). Para una cuenta nueva:
`--parameter-overrides CrearBucket=si`.

## Pasos (en orden, cada uno con aprobación)

0. Iniciar sesión: `aws login --profile oceanos` (o `aws sso login --profile oceanos`).
1. Crear la pila: CloudFront y la política del bucket (y el bucket si `CrearBucket=si`). Tarda unos 5 minutos:
   ```bash
   aws cloudformation deploy --profile oceanos --region us-east-2 \
     --stack-name w2c-sitio --template-file infra/cloudfront.yaml
   aws cloudformation describe-stacks --stack-name w2c-sitio --profile oceanos --region us-east-2 \
     --query "Stacks[0].Outputs"
   ```
2. Subir los datos del mes (lo hace el exportador; ver `exportador/README.md`).
3. Publicar el sitio. Primero simular y después aplicar:
   ```bash
   scripts/desplegar.sh            # solo muestra lo que cambiaría
   scripts/desplegar.sh --aplicar  # sube e invalida la caché del HTML
   ```
4. Comprobar `https://<dominio>/es/mapa/` y una petición de rango:
   `curl -r 0-99 -I https://<dominio>/datos/ultimo.json`, que debe responder `206`.

## Decisiones

- **Caché:**
  - `_astro/` (con huella en el nombre): 1 año, inmutable.
  - HTML y fotos: 5 minutos.
  - COG: 1 año, porque cada mes tiene su propia ruta.
  - `ultimo.json`: 5 minutos.
  - Tras publicar el sitio solo se invalida el HTML.
- **CORS en `/datos/*`** abierto a cualquier origen, solo lectura, con `Range`. Así los científicos
  pueden abrir los COG desde QGIS, notebooks u otros visores. El propio sitio no lo necesita, porque
  usa el mismo dominio.
- **404:** sin `s3:ListBucket`, S3 responde 403 a lo que no existe. CloudFront lo convierte en
  `/404.html` con estado 404.
- **Rutas:** una función de CloudFront añade `index.html` a las rutas que terminan en `/` y
  redirige con 301 las que no tienen barra final, como pide `trailingSlash: 'always'`.
- **Seguridad:** se usa la política administrada `SecurityHeadersPolicy` (HSTS, nosniff,
  frame-options, referrer). Todavía no hay CSP: el visor carga teselas de OpenFreeMap y Esri y usa
  workers. Se añadirá con el dominio propio.
- **Dominio propio:** pendiente. Requiere un certificado de ACM en us-east-1 y `Aliases` en la
  distribución.

## Datos: mes público e historial

Bajo `datos/` hay dos árboles:

| Árbol | Qué contiene | Quién lo ve |
|---|---|---|
| `datos/publico/` | el mes publicado (`<mes>/…`) y `ultimo.json` | todos |
| `datos/historial/` | todos los meses (`<mes>/…` con su `manifiesto.json`) y `meses.json` | expertos con cuenta (fase 2); hasta entonces, privado |

Flujo de cada mes (los tres primeros pasos son locales):

```bash
P="env PYTHONPATH=.:$HOME/projects/oceanos micromamba run -n acolite python -u -m exportador"
$P exportar --storage /mnt/e/storage --salida datos-locales/web --mes AAAA-MM   # al historial, con sus vistas
# revisar el mes en local (npm run dev; PUBLIC_MODO=expertos para recorrer el historial)
$P publicar --salida datos-locales/web --mes AAAA-MM                            # pasa a ser el mes público
$P subir --salida datos-locales/web                                             # historial, copia pública en S3, borra lo viejo
```

`subir` copia el mes público dentro de S3 desde `historial/` (no lo vuelve a subir) y deja
`publico/ultimo.json` para el final.

## Previa para expertos (mientras CloudFront siga bloqueado)

`scripts/previa.sh` simula por defecto; `--aplicar` la abre y `--retirar` la deshace.

- **Qué queda público:**
  - Lectura (no listado) de `datos/publico/*` en `oceanos-web` (el mes publicado), por el endpoint HTTPS de S3, con CORS para `Range`.
  - El bucket `oceanos-web-previa` con el sitio, compilado en modo público.
- **Qué sigue privado:**
  - `datos/historial/` se sube, pero no se abre: S3 no puede pedir inicio de sesión. Se abrirá solo a expertos con CloudFront y Cognito.
  - `sitio/`, `catalog/` y `oceanos-archivo`.
  - Se rechazan las conexiones sin HTTPS a `oceanos-web` (la regla se añade si no estaba y se queda al retirar).
- **Dirección:** `https://oceanos-web-previa.s3.us-east-2.amazonaws.com/es/`. No se indexa (`noindex` y `robots.txt`).
  - Hay que compartirla con `/es/` o `/en/`: la raíz da 403, porque por HTTPS S3 no busca `index.html`. Por eso el script guarda cada página también con la clave de su ruta (`es/mapa/`).
  - La del hosting web (`http://oceanos-web-previa.s3-website.us-east-2.amazonaws.com/es/`) sigue activa, pero solo por HTTP: los celulares que fuerzan HTTPS no la abren.
- **Política anterior:** se guarda en `infra/.politica-anterior.json` (ignorado por git), y `--retirar` la restaura; si no había, quita solo la regla de lectura pública.
- **Alarma de presupuesto:** `CORREO=... scripts/previa.sh --aplicar` crea una de 20 USD/mes.
- **Antes de la fase 2:** correr `scripts/previa.sh --retirar` antes de crear la pila `w2c-sitio`, porque su política reemplaza la del bucket. Después se protege `datos/historial/*` con cookies firmadas y cuentas de Cognito (ver `docs/superpowers/plans/2026-12-14-previa-expertos-meses.md`).

## Vista previa local de la compilación

```bash
npm run build && npm run preview   # http://127.0.0.1:4401/ con los datos de datos-locales/web
```
