#!/usr/bin/env bash
# Previa para expertos, de acceso libre, mientras CloudFront siga bloqueado en la cuenta.
#
#   scripts/previa.sh              # SIMULA: compila y muestra cada paso; no toca AWS
#   scripts/previa.sh --aplicar    # abre la lectura de datos/ y publica el sitio en oceanos-web-previa
#   scripts/previa.sh --retirar    # deshace todo lo anterior (antes de crear la pila w2c-sitio)
#
# Qué queda público: solo datos/publico/* de oceanos-web (el mes publicado; lectura, sin listar) y el bucket de
# la previa. datos/historial/ (todos los meses) sigue privado hasta la fase 2 (CloudFront y cuentas de expertos),
# igual que sitio/, catalog/ y oceanos-archivo; se mantiene el rechazo de conexiones sin HTTPS.
# Variables: AWS_PROFILE (oceanos), BUCKET (oceanos-web), PREVIA (oceanos-web-previa), REGION (us-east-2),
# CORREO (aviso de la alarma de presupuesto de 20 USD; sin él no se crea la alarma).
set -euo pipefail

PERFIL="${AWS_PROFILE:-oceanos}"
BUCKET="${BUCKET:-oceanos-web}"
PREVIA="${PREVIA:-oceanos-web-previa}"
REGION="${REGION:-us-east-2}"
CORREO="${CORREO:-}"
MODO="${1:-simular}"
case "$MODO" in simular|--aplicar|--retirar) ;; *) echo "Uso: $0 [--aplicar|--retirar]" >&2; exit 2 ;; esac

cd "$(dirname "$0")/.."
ANTERIOR=infra/.politica-anterior.json
DATOS_URL="https://$BUCKET.s3.$REGION.amazonaws.com/datos/"
SITIO_URL="https://$PREVIA.s3.$REGION.amazonaws.com/es/"
aws_() { aws --profile "$PERFIL" --region "$REGION" "$@"; }
# En la simulación, los pasos que cambian algo solo se muestran.
hacer() { if [[ "$MODO" == simular ]]; then printf '  + aws'; printf ' %q' "$@"; echo; else aws_ "$@"; fi; }
paso() { echo; echo "» $*"; }

politica_datos() {   # la política actual (o vacía), la lectura pública de datos/publico/* y el rechazo sin HTTPS
  python3 - "$1" infra/previa-datos-politica.json "$BUCKET" <<'PY'
import json, sys
actual, extra, bucket = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3]
politica = json.loads(actual) if actual.strip() else {'Version': '2012-10-17', 'Statement': []}
extra['Resource'] = f'arn:aws:s3:::{bucket}/datos/publico/*'
politica['Statement'] = [s for s in politica['Statement'] if s.get('Sid') != extra['Sid']] + [extra]
if not any(s.get('Sid') == 'SoloHttps' for s in politica['Statement']):   # el bucket puede no tener política
    politica['Statement'].append({'Sid': 'SoloHttps', 'Effect': 'Deny', 'Principal': '*', 'Action': 's3:*',
                                  'Resource': [f'arn:aws:s3:::{bucket}', f'arn:aws:s3:::{bucket}/*'],
                                  'Condition': {'Bool': {'aws:SecureTransport': 'false'}}})
print(json.dumps(politica))
PY
}

if [[ "$MODO" == --retirar ]]; then
  # Primero se cierra: si algo falla después, los datos ya no son públicos.
  paso "1. Volver a bloquear el acceso público de $BUCKET"
  hacer s3api put-public-access-block --bucket "$BUCKET" --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
  paso "2. Restaurar la política de $BUCKET"
  if [[ -s "$ANTERIOR" ]]; then hacer s3api put-bucket-policy --bucket "$BUCKET" --policy "file://$ANTERIOR"
  else echo "  (antes no había política: se quita la regla PreviaLecturaDatos y queda el rechazo sin HTTPS)"
    actual=$(aws_ s3api get-bucket-policy --bucket "$BUCKET" --query Policy --output text)
    resto=$(python3 -c 'import json,sys; p=json.loads(sys.argv[1]); p["Statement"]=[s for s in p["Statement"] if s.get("Sid")!="PreviaLecturaDatos"]; print(json.dumps(p) if p["Statement"] else "")' "$actual")
    if [[ -n "$resto" ]]; then hacer s3api put-bucket-policy --bucket "$BUCKET" --policy "$resto"
    else hacer s3api delete-bucket-policy --bucket "$BUCKET"; fi   # S3 rechaza una política sin reglas
  fi
  paso "3. Quitar CORS de $BUCKET"
  hacer s3api delete-bucket-cors --bucket "$BUCKET"
  paso "4. Vaciar y borrar $PREVIA"
  hacer s3 rb "s3://$PREVIA" --force
  echo; echo "Previa retirada. La alarma de presupuesto, si se creó, sigue (bórrala en AWS Budgets si ya no la quieres)."
  exit 0
fi

paso "0. Compilar la previa (modo público: solo el mes publicado; sin indexar; datos en $DATOS_URL)"
PUBLIC_PREVIA=1 PUBLIC_DATOS_URL="$DATOS_URL" npm run build --silent
cp scripts/robots-previa.txt dist/robots.txt

if [[ "$MODO" == --aplicar ]]; then
  CUENTA=$(aws_ sts get-caller-identity --query Account --output text)
  bloqueo=$(aws_ s3control get-public-access-block --account-id "$CUENTA" \
    --query 'PublicAccessBlockConfiguration.[BlockPublicPolicy,RestrictPublicBuckets]' --output text 2>/dev/null || echo "False False")
  if [[ "$bloqueo" == *True* ]]; then
    echo "La cuenta $CUENTA bloquea las políticas públicas para todos sus buckets ($bloqueo)." >&2
    echo "Hay que aflojarlo a nivel de cuenta (s3control put-public-access-block) antes de seguir. No se cambió nada." >&2
    exit 1
  fi
fi

paso "1. Guardar la política actual de $BUCKET en $ANTERIOR"
if [[ "$MODO" == --aplicar ]]; then
  if [[ ! -e "$ANTERIOR" ]]; then   # la primera vez: la de antes de la previa
    aws_ s3api get-bucket-policy --bucket "$BUCKET" --query Policy --output text > "$ANTERIOR" 2>/dev/null || : > "$ANTERIOR"
  fi
  actual=$(aws_ s3api get-bucket-policy --bucket "$BUCKET" --query Policy --output text 2>/dev/null || true)
else
  echo "  + aws s3api get-bucket-policy --bucket $BUCKET > $ANTERIOR"
  actual=''
fi

paso "2. Permitir políticas públicas en $BUCKET (las ACL públicas siguen bloqueadas)"
hacer s3api put-public-access-block --bucket "$BUCKET" --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=false,RestrictPublicBuckets=false

paso "3. Política de $BUCKET: la actual más lectura pública de datos/publico/* y rechazo sin HTTPS (historial privado; nada de listar)"
nueva=$(politica_datos "$actual")
[[ "$MODO" == simular ]] && echo "  (se suma a la política actual; regla que se añade:)" && python3 -m json.tool infra/previa-datos-politica.json | sed 's/^/    /'
hacer s3api put-bucket-policy --bucket "$BUCKET" --policy "$nueva"

paso "4. CORS de $BUCKET: GET y HEAD con Range desde cualquier origen"
hacer s3api put-bucket-cors --bucket "$BUCKET" --cors-configuration file://infra/previa-cors.json

paso "5. Bucket $PREVIA con hosting web"
if [[ "$MODO" != --aplicar ]] || ! aws_ s3api head-bucket --bucket "$PREVIA" 2>/dev/null; then
  hacer s3api create-bucket --bucket "$PREVIA" --create-bucket-configuration "LocationConstraint=$REGION"
fi
hacer s3api put-public-access-block --bucket "$PREVIA" --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=false,RestrictPublicBuckets=false
hacer s3api put-bucket-policy --bucket "$PREVIA" --policy \
  "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Sid\":\"PreviaLectura\",\"Effect\":\"Allow\",\"Principal\":\"*\",\"Action\":\"s3:GetObject\",\"Resource\":\"arn:aws:s3:::$PREVIA/*\"}]}"
hacer s3 website "s3://$PREVIA" --index-document index.html --error-document 404.html
hacer s3 sync dist/_astro "s3://$PREVIA/_astro" --cache-control "public, max-age=31536000, immutable"
hacer s3 sync dist "s3://$PREVIA" --exclude "_astro/*" --exclude "*/" --delete --cache-control "public, max-age=300"
# HTTPS: el hosting web solo atiende HTTP y muchos celulares abren los enlaces por HTTPS. El endpoint HTTPS de S3 no
# busca index.html, así que cada página se guarda también con la clave de su ruta («es/mapa/»).
rutas=$(cd dist && find . -mindepth 2 -name index.html | sed 's|^\./||; s|index\.html$||' | sort)
for r in $rutas; do
  hacer s3api put-object --bucket "$PREVIA" --key "$r" --body "dist/${r}index.html" \
    --content-type "text/html; charset=utf-8" --cache-control "public, max-age=300" --query ETag --output text
done
if [[ "$MODO" == --aplicar ]]; then   # rutas de páginas que ya no existen
  for k in $(aws_ s3api list-objects-v2 --bucket "$PREVIA" --query "Contents[?ends_with(Key, '/')].Key" --output text); do
    grep -qxF "$k" <<<"$rutas" || hacer s3api delete-object --bucket "$PREVIA" --key "$k"
  done
fi

paso "6. Alarma de presupuesto (20 USD/mes)"
if [[ -z "$CORREO" ]]; then echo "  (sin CORREO=...: no se crea la alarma)"
else
  hacer budgets create-budget --account-id "${CUENTA:-<cuenta>}" \
    --budget '{"BudgetName":"oceanos-web-previa","BudgetLimit":{"Amount":"20","Unit":"USD"},"TimeUnit":"MONTHLY","BudgetType":"COST"}' \
    --notifications-with-subscribers "[{\"Notification\":{\"NotificationType\":\"ACTUAL\",\"ComparisonOperator\":\"GREATER_THAN\",\"Threshold\":80,\"ThresholdType\":\"PERCENTAGE\"},\"Subscribers\":[{\"SubscriptionType\":\"EMAIL\",\"Address\":\"$CORREO\"}]}]"
fi

echo
if [[ "$MODO" == simular ]]; then
  echo "Simulación terminada: no se tocó AWS. Repite con --aplicar para abrir la previa."
else
  echo "Previa abierta: $SITIO_URL"
  echo "Comprueba: curl -sI -r 0-99 ${DATOS_URL}publico/ultimo.json   (debe dar 206)"
fi
