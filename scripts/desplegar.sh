#!/usr/bin/env bash
# Publica el sitio compilado en s3://BUCKET/sitio/ y limpia la caché de CloudFront.
# Por defecto solo SIMULA (aws s3 sync --dryrun). Para publicar de verdad: --aplicar.
#
#   scripts/desplegar.sh                 # compila y muestra lo que cambiaría
#   scripts/desplegar.sh --aplicar       # compila, sube e invalida la caché
#
# Variables: AWS_PROFILE (oceanos), BUCKET (oceanos-web), REGION (us-east-2),
# DISTRIBUCION (id de CloudFront; si falta, se lee de la pila w2c-sitio).
# Los datos (datos/) no se tocan aquí: los sube `python -m exportador subir`.
set -euo pipefail

PERFIL="${AWS_PROFILE:-oceanos}"
BUCKET="${BUCKET:-oceanos-web}"
REGION="${REGION:-us-east-2}"
PILA="${PILA:-w2c-sitio}"
APLICAR=0
[[ "${1:-}" == "--aplicar" ]] && APLICAR=1

cd "$(dirname "$0")/.."
aws_() { aws --profile "$PERFIL" --region "$REGION" "$@"; }

echo "» Pruebas y compilación"
npm test --silent
npm run build --silent

SECO=(--dryrun); (( APLICAR )) && SECO=()
DESTINO="s3://$BUCKET/sitio"

# 1) Recursos con huella en el nombre (_astro/): un año, inmutables.
aws_ s3 sync dist/_astro "$DESTINO/_astro" "${SECO[@]}" \
  --cache-control "public, max-age=31536000, immutable"
# 2) Todo lo demás (HTML, fotos, favicon): cinco minutos, para que un cambio se vea pronto.
aws_ s3 sync dist "$DESTINO" "${SECO[@]}" --exclude "_astro/*" --delete \
  --cache-control "public, max-age=300"

if (( ! APLICAR )); then
  echo
  echo "Simulación terminada: no se subió nada. Repite con --aplicar para publicar."
  exit 0
fi

DIST_ID="${DISTRIBUCION:-$(aws_ cloudformation describe-stacks --stack-name "$PILA" \
  --query "Stacks[0].Outputs[?OutputKey=='IdDistribucion'].OutputValue" --output text 2>/dev/null || true)}"
if [[ -z "$DIST_ID" || "$DIST_ID" == "None" ]]; then
  echo "Subido a $DESTINO. Todavía no hay CloudFront (pila $PILA): no hay caché que invalidar."
  exit 0
fi
echo "» Invalidando la caché de $DIST_ID (solo HTML; /datos/ no se toca)"
aws_ cloudfront create-invalidation --distribution-id "$DIST_ID" --paths "/" "/index.html" "/404.html" "/es/*" "/en/*" \
  --query "Invalidation.Id" --output text
echo "Publicado."
