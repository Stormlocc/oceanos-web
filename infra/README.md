# Despliegue de Water2Coast

Todo vive en el bucket `oceanos-web` (cuenta del perfil `oceanos`, us-east-2), que crea la propia pila:

| Prefijo | Qué contiene | Quién lo sube |
|---|---|---|
| `datos/` | `ultimo.json`, los COG y las vistas del mes | `python -m exportador subir` |
| `sitio/` | el sitio compilado (`dist/`) | `scripts/desplegar.sh` |

Una sola distribución de CloudFront sirve ambos prefijos desde el mismo dominio. Por eso el sitio
se compila con la URL de datos por defecto (`/datos/`) y no necesita `PUBLIC_DATOS_URL`. El bucket
sigue privado; solo CloudFront lo lee, mediante Origin Access Control.

## Estado (09-12-2026)

- **Bucket `oceanos-web`:** creado el 09-12-2026. Es privado (sin acceso público), está cifrado con AES256, rechaza
  conexiones sin HTTPS y queda fuera de la pila.
- **Datos de septiembre:** subidos con `python -m exportador subir`.
- **CloudFront: bloqueado.** AWS rechazó crear la distribución con este mensaje: "Your account must be verified before
  you can add new CloudFront resources". Hay que abrir un caso en AWS Support (cuenta 811597948516) y pegar ese
  mensaje. Mientras no se resuelva, el sitio no tiene dirección pública.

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

## Vista previa local de la compilación

```bash
npm run build && npm run preview   # http://127.0.0.1:4401/ con los datos de datos-locales/web
```
