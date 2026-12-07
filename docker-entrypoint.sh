#!/bin/sh
set -eu

if [ "${SKIP_MIGRATIONS:-false}" != "true" ]; then
  echo "[jostino] Running database migrations..."
  attempt=1
  max_attempts=5
  until /opt/prisma-cli/node_modules/.bin/prisma migrate deploy --schema=/app/prisma/schema.prisma; do
    if [ "$attempt" -ge "$max_attempts" ]; then
      echo "[jostino] Database migration failed after ${max_attempts} attempts." >&2
      exit 1
    fi
    echo "[jostino] Migration attempt ${attempt} failed; retrying in 3s..."
    attempt=$((attempt + 1))
    sleep 3
  done
fi

if [ "${RUN_SEED:-false}" = "true" ]; then
  echo "[jostino] Running database seed..."
  node /app/prisma/seed.cjs
fi

exec "$@"
