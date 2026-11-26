#!/usr/bin/env bash
# Respaldo externo; requiere pg_dump, pg_restore, AWS CLI, DATABASE_URL, S3_BUCKET.
set -euo pipefail
: "${DATABASE_URL:?Falta DATABASE_URL en secret del servidor CI}"
: "${S3_BUCKET:?Falta S3_BUCKET del almacenamiento externo}"
command -v pg_dump >/dev/null || { echo "Instala postgresql-client" >&2; exit 1; }
command -v pg_restore >/dev/null || { echo "Instala postgresql-client" >&2; exit 1; }
command -v aws >/dev/null || { echo "Instala AWS CLI" >&2; exit 1; }
work="$(mktemp -d)";trap 'rm -rf "$work"' EXIT
stamp="$(date -u +%Y-%m-%dT%H-%M-%SZ)"
path="$work/sefel-$stamp.dump"
pg_dump --dbname="$DATABASE_URL" --format=custom --no-owner --no-acl --file="$path"
pg_restore --list "$path" > "$work/backup-manifest.txt"
test -s "$work/backup-manifest.txt"
aws s3 cp "$path" "s3://$S3_BUCKET/sefel-database/sefel-$stamp.dump" --sse AES256
printf 'Respaldo creado y estructura verificada: %s\n' "$stamp"
# Nota: pg_restore --list valida estructura, NO reemplaza una restauración real de prueba.
