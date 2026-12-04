#!/bin/sh
set -e
if [ -d prisma/migrations ] && [ "$(ls -A prisma/migrations 2>/dev/null)" ]; then
  echo "Applying migrations"; npx prisma migrate deploy
else
  # First deploy with no migration files: create the schema. Without --accept-data-loss this refuses destructive changes.
  echo "No migrations found: running prisma db push"; npx prisma db push
fi
exec node dist/main.js
