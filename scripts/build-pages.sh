#!/usr/bin/env bash
# Arma la página para GitHub Pages en la carpeta indicada (por defecto _site).
# Uso: API_URL=https://api.tudominio.com scripts/build-pages.sh [_site]
set -euo pipefail
OUT="${1:-_site}"
API_URL="${API_URL:-}"
API_URL="${API_URL%/}"

if [[ ! "$API_URL" =~ ^https?://[^/]+$ ]]; then
  echo "::error::Define la variable API_URL con la dirección del servidor, por ejemplo https://api.tudominio.com (sin ruta ni / final)." >&2
  exit 1
fi

rm -rf "$OUT"
cp -R public "$OUT"

# Dirección de la API para la página.
printf "// Generado al publicar. Dirección del servidor (API).\nwindow.MC_API = '%s';\n" "$API_URL" > "$OUT/config.js"

# GitHub Pages no permite cabeceras propias: la política de seguridad va en una etiqueta <meta>.
CSP="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' ${API_URL}; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; object-src 'none'"
python3 - "$OUT/index.html" "$CSP" <<'PY'
import sys
path, csp = sys.argv[1], sys.argv[2]
s = open(path, encoding="utf-8").read()
meta = '<meta http-equiv="Content-Security-Policy" content="%s">\n<meta name="referrer" content="no-referrer">' % csp
open(path, "w", encoding="utf-8").write(s.replace("<!--CSP-->", meta, 1))
PY

# Dominio propio opcional para la página.
if [[ -n "${PAGES_CNAME:-}" ]]; then echo "$PAGES_CNAME" > "$OUT/CNAME"; fi
touch "$OUT/.nojekyll"
echo "Página lista en $OUT (API: $API_URL)"
