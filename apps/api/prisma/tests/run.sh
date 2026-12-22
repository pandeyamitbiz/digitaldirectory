#!/usr/bin/env bash
# Applies the migrations to an empty database and runs the constraint checks.
# Needs ADMIN_DATABASE_URL: a server where this user may create databases.
set -euo pipefail
cd "$(dirname "$0")/.."
admin="${ADMIN_DATABASE_URL:-postgresql://dd:dd@localhost:5432/postgres}"
name="dd_constraints_$$"
psql -q "$admin" -c "CREATE DATABASE $name"
trap 'psql -q "$admin" -c "DROP DATABASE $name"' EXIT
target="${admin%/*}/$name"
for file in migrations/*/migration.sql; do
  PGOPTIONS='-c client_min_messages=warning' psql -q -v ON_ERROR_STOP=1 "$target" -f "$file" >/dev/null
done
result="$(PGOPTIONS='-c client_min_messages=warning' psql -At -v ON_ERROR_STOP=1 "$target" -f tests/constraints.test.sql | tail -n 20)"
echo "$result"
grep -Eq '^[1-9][0-9]*\|0$' <<<"$result"
