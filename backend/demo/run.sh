#!/usr/bin/env bash

set -euo pipefail

postgresql_database=demo
tester_email=tester@breedersdb.com
tester_password=Asdfasdf.1

base_dir=$(dirname "$(realpath "$0")")
backend_dir=$(realpath "${base_dir}/..")
cloud_function_dir=$(realpath "${backend_dir}/../cloud-function")

YELLOW="\e[1;33m"
NC="\e[0m"

function usage() {
  cat << EOF
Usage:
  $0 [options]

Options:
  -h, --help       Show this help message and exit
  --switch-back    Switch Hasura back to your dev database and the
                   cloud-function back to your dev bucket

Description:
  Brings up the local demo: Hasura on the 'demo' database (created if missing)
  and the cloud-function on the 'demo-bucket', preloaded with demo/assets.
  Then it resets the demo database to the demo data (see load.sh) and creates
  the user ${tester_email} if missing.

  Every run resets the demo data. Users survive, as on the deployed demo.
  Your dev database and bucket stay untouched.
EOF
}

function start_cloud_function() {
  echo "Starting cloud-function on demo-bucket..."
  docker compose \
    --file="${cloud_function_dir}/docker-compose.yaml" \
    --file="${base_dir}/cloud-function.override.yaml" \
    up --build -d
}

function ensure_demo_database_exists() {
  cd "${backend_dir}"

  docker compose up -d postgres

  cat << EOF | timeout --foreground 30s sh
while ! docker compose exec -T postgres pg_isready -q -U postgres; do
  sleep 1
  echo "Waiting for PostgreSQL to be ready..."
done
EOF

  if ! docker compose exec -T postgres psql -U postgres -Atc "select 1 from pg_database where datname = '${postgresql_database}'" | grep -q 1; then
    echo "Creating database ${postgresql_database}..."
    docker compose exec -T postgres createdb -U postgres "${postgresql_database}"
  fi
}

function start_hasura() {
  echo "Connecting Hasura to the ${postgresql_database} database..."
  cd "${backend_dir}"

  # --no-deps: POSTGRES_DB only matters to Hasura, don't recreate postgres
  POSTGRES_DB=${postgresql_database} docker compose up -d --no-deps hasura nginx
  # so nginx picks up the restarted cloud-function
  docker compose restart nginx

  cat << EOF | timeout 30s bash
while ! curl -s -o /dev/null http://localhost:8080/healthz; do
  sleep 1
done
EOF

  hasura metadata apply --skip-update-check # connect hasura to the database
  hasura migrate apply --all-databases --skip-update-check
  hasura metadata apply --skip-update-check # effectively apply the metadata
}

# hasura first: a cloud-function on the dev bucket with hasura still on the demo
# database would let the PruneAssets cron delete the dev assets
function switch_back() {
  echo "Connecting Hasura to your dev database..."
  docker compose --file="${backend_dir}/docker-compose.yaml" up -d hasura

  echo "Starting cloud-function on your dev bucket..."
  docker compose --file="${cloud_function_dir}/docker-compose.yaml" up --build -d

  # so nginx picks up the restarted cloud-function
  docker compose --file="${backend_dir}/docker-compose.yaml" up -d
  docker compose --file="${backend_dir}/docker-compose.yaml" restart nginx
}

function ensure_tester_exists() {
  local admin_secret query
  admin_secret=$(grep -E '^HASURA_GRAPHQL_ADMIN_SECRET=' "${backend_dir}/.env" | cut -d= -f2-)

  query=$(jq -n --arg email "${tester_email}" --arg password "${tester_password}" '{
    query: "query ($email: citext!) { users(where: {email: {_eq: $email}}) { id } }",
    variables: {email: $email}
  }')
  if curl -sS -H "x-hasura-admin-secret: ${admin_secret}" --data-binary "${query}" \
    http://localhost:8080/v1/graphql | jq -e '.data.users | length > 0' > /dev/null; then
    return
  fi

  echo "Creating user ${tester_email}..."
  query=$(jq -n --arg email "${tester_email}" --arg password "${tester_password}" '{
    query: "mutation ($email: citext!, $password: String!) { InsertUser(object: {email: $email, password: $password}) { id } }",
    variables: {email: $email, password: $password}
  }')
  curl -sS -H "x-hasura-admin-secret: ${admin_secret}" --data-binary "${query}" \
    http://localhost:8080/v1/graphql | jq -e '.data.InsertUser.id' > /dev/null
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0;;
    --switch-back) switch_back; exit 0;;
    *) usage; exit 1;;
  esac
done

start_cloud_function
ensure_demo_database_exists
start_hasura
"${base_dir}/load.sh"
ensure_tester_exists

echo ""
echo -e "${YELLOW}INFO${NC} The demo is running. Log in with ${tester_email} / ${tester_password}"
echo "     To switch back to your dev database and bucket, run: $0 --switch-back"
