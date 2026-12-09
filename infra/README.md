# Despliegue de Water2Coast (preparado, no aplicado)

Todo vive en el bucket existente `oceanos-web` (cuenta del perfil `oceanos`, us-east-2):

| Prefijo | Qué contiene | Quién lo sube |
|---|---|---|
| `datos/` | `ultimo.json` y los COG del mes | `python -m exportador subir` |
| `sitio/` | el sitio compilado (`dist/`) | `scripts/desplegar.sh` |

Una sola distribución de CloudFront sirve ambos prefijos desde el mismo dominio. Por eso el sitio
se compila con la URL de datos por defecto (`/datos/`) y no necesita `PUBLIC_DATOS_URL`. El bucket
sigue privado; solo CloudFront lo lee, mediante Origin Access Control.

## Pasos (en orden, cada uno con aprobación)

0. Iniciar sesión: `aws login --profile oceanos` (o `aws sso login --profile oceanos`).
1. **Revisar la política actual del bucket.** La plantilla define una política nueva que
   **reemplaza** la existente:
   ```bash
   aws s3api get-bucket-policy --bucket oceanos-web --profile oceanos
   ```
   Si devuelve una política, hay que fusionar sus declaraciones en `PoliticaBucket` antes de seguir.
2. Crear la pila (unos 5 minutos):
   ```bash
   aws cloudformation deploy --profile oceanos --region us-east-2 \
     --stack-name w2c-sitio --template-file infra/cloudfront.yaml
   aws cloudformation describe-stacks --stack-name w2c-sitio --profile oceanos --region us-east-2 \
     --query "Stacks[0].Outputs"
   ```
3. Subir los datos del mes (lo hace el exportador; ver `exportador/README.md`).
4. Publicar el sitio. Primero simular y después aplicar:
   ```bash
   scripts/desplegar.sh            # solo muestra lo que cambiaría
   scripts/desplegar.sh --aplicar  # sube e invalida la caché del HTML
   ```
5. Comprobar `https://<dominio>/es/mapa/` y una petición de rango:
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

## Vista previa local de la compilación

```bash
npm run build && npm run preview   # http://127.0.0.1:4401/ con los datos de datos-locales/web
```
