#!/usr/bin/env bash

set -euo pipefail

base_dir=$(dirname "$(realpath "$0")")
backend_dir=$(realpath "${base_dir}/..")

endpoint=http://localhost:8080
admin_secret="${HASURA_GRAPHQL_ADMIN_SECRET:-}"

function usage() {
  cat << EOF
Usage:
  $0 [options]

Options:
  -h, --help                Show this help message and exit
  --endpoint <url>          Hasura endpoint (default: ${endpoint})
  --admin-secret <secret>   Hasura admin secret (default: the HASURA_GRAPHQL_ADMIN_SECRET
                            environment variable, else the one in backend/.env)

Description:
  Replaces all data of the given Hasura instance with the demo data, except
  users, user tokens and the lookup tables of the migrations (see reset.sql).

  Refuses to run unless the target database is named 'demo' or 'test', and
  unless its migrations are exactly the local ones, because the demo data only
  fits that schema.

  Reset and demo data run in a single transaction: if anything fails, the
  database is left unchanged.

  It does not upload the photos and attachments (demo/assets). See run.sh
  (local) or the reset-demo play of the deploy repo.
EOF
}

function check_migrations_match() {
  echo "Checking migrations..."

  local status
  status=$(hasura migrate status \
    --database-name Postgres \
    --endpoint "${endpoint}" \
    --admin-secret "${admin_secret}" \
    --skip-update-check)

  local rows
  rows=$(echo "${status}" | grep -E '^[0-9]' || true)
  if [ -z "${rows}" ]; then
    echo "ERROR: Could not read the migration status of ${endpoint}:"
    echo "${status}"
    exit 1
  fi

  # every row must be present locally (source) and applied (database).
  # match the whole row: 'Not Present  Present' also ends in 'Present  Present'
  if echo "${rows}" | grep -v -E '^[0-9]+\s+\S+\s+Present\s+Present\s*$'; then
    echo "ERROR: The migrations of ${endpoint} differ from the local ones (see above). Deploy first."
    exit 1
  fi
}

# reads the sql from stdin: as an argument, the demo data exceeds Linux's 128 KB limit per argument
function run_sql() {
  jq -Rs '{type: "run_sql", args: {source: "Postgres", sql: .}}' \
    | curl --fail-with-body -sS \
      -H 'Content-Type: application/json' \
      -H "x-hasura-admin-secret: ${admin_secret}" \
      --data-binary @- \
      "${endpoint}/v2/query"
}

function check_database_name() {
  local database
  database=$(echo 'select current_database()' | run_sql | jq -r '.result[1][0]')

  # never wipe a database with real data, e.g. the local dev database or another instance's.
  # the deployed demo's database is named demo too (pg_db_name in the deploy repo's inventory)
  if [[ "${database}" != "demo" && "${database}" != "test" ]]; then
    echo "ERROR: ${endpoint} is connected to the database '${database}'. Only 'demo' or 'test' may be reset."
    exit 1
  fi
}

function load_demo_data() {
  echo "Loading demo data..."

  # run_sql executes everything in one transaction
  cat "${base_dir}/reset.sql" "${backend_dir}"/seeds/Postgres/*.sql | run_sql > /dev/null
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0;;
    --endpoint) endpoint="$2"; shift 2;;
    --admin-secret) admin_secret="$2"; shift 2;;
    *) usage; exit 1;;
  esac
done

if [ -z "${admin_secret}" ]; then
  admin_secret=$(grep -E '^HASURA_GRAPHQL_ADMIN_SECRET=' "${backend_dir}/.env" | cut -d= -f2-)
fi

cd "${backend_dir}"
check_database_name
check_migrations_match
load_demo_data
echo "Demo data loaded into ${endpoint}."
