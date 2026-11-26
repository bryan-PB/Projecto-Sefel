#!/usr/bin/env bash
# Genera exclusivamente los archivos que se pueden publicar como sitio estático.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p _public_dist
cp index.html styles.css app.js config.js _public_dist/
mkdir -p _public_dist/assets
cp assets/logo-sefel.png assets/favicon.png _public_dist/assets/
cat > _public_dist/_headers <<'HDR'
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Permissions-Policy: geolocation=(), microphone=(), camera=()
  Content-Security-Policy: default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; connect-src 'self' https://*.supabase.co https://challenges.cloudflare.com; img-src 'self' data: https://*.supabase.co; frame-src https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
HDR
touch _public_dist/.nojekyll
printf 'Directorio de despliegue listo: %s/_public_dist\n' "$PWD"
