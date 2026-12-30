#!/usr/bin/env bash
# Testet die Kunden-Migration an einem lokalen Wegwerf-Postgres.
# Aufruf: PGHOST=… PGUSER=… tests/migration.sh   (Nutzer braucht Superuser-Rechte)
set -euo pipefail
cd "$(dirname "$0")/.."
db="pruefwerk_test_$$"
createdb "$db"
trap 'dropdb "$db"; psql -qd postgres -c "drop role if exists anon, authenticated"' EXIT
psql -qv ON_ERROR_STOP=1 -d "$db" -f tests/schema_vorher.sql
psql -q1v ON_ERROR_STOP=1 -d "$db" -f supabase/migrations/20261230120000_mehrere_kunden.sql
psql -q1v ON_ERROR_STOP=1 -d "$db" -f tests/migration_pruefen.sql
echo "Migration in Ordnung"
