#!/usr/bin/env bash

set -euo pipefail

postgresql_database=${POSTGRES_DB:-test}
pgpassword=${PGPASSWORD:-postgres}

base_dir=$(dirname $(realpath $0))
quick=0
keep_test_db=0
bun_args=()

YELLOW="\e[1;33m"
NC="\e[0m"

function usage() {
  cat << EOF
Usage:
  $0 [options]

Options:
  -h, --help  Show this help message and exit
  --quick     Skip environment setup and reuse the existing test environment;
              implies --keep-test-db
  --keep-test-db
              Leave Hasura connected to the test database after the run
  *           Any other options are passed to 'bun test'

Description:
  This script runs the tests against the running API. It sets up a test
  environment with a PostgreSQL database and a Hasura instance, applies the
  migrations, and runs the tests.

  The script can be run with the '--quick' option to skip the environment setup
  and reuse the existing test environment. This can be useful for running the
  tests multiple times without waiting for the environment to be set up each
  time. If the database schema has changed, or there are leftovers from previous
  runs, it is recommended to run the script without the '--quick' option.

  After the run, Hasura is switched back to the regular database, unless
  '--keep-test-db' or '--quick' is given. This way, repeated '--quick' runs
  start the tests right away.

  Test files can be given as paths (e.g. api-tests/database/cultivars.test.ts)
  from any directory; they are rewritten to the path 'bun test' expects.

  It is just a wrapper around the 'bun test' command, so all the options for
  that command can be passed to this script as well. See 'bun test --help' for
  more information.
EOF
}

function check_bash_version() {
  if [ "${BASH_VERSINFO[0]}" -lt 5 ]; then
    echo "ERROR: Bash 5 or later is required to run this script."
    exit 1
  fi
}

function check_bun_installed() {
  if ! command -v bun &> /dev/null; then
    echo "ERROR: 'bun' is not installed. See https://bun.sh/ for installation instructions."
    exit 1
  fi
}

function ensure_postgres_is_running() {
  cd "${base_dir}/../backend"

  if ! docker compose ps | grep -q postgres; then
    echo "Starting PostgreSQL..."
    POSTGRES_DB=${postgresql_database} docker compose up -d postgres

    cat << EOF | timeout --foreground 30s sh
while ! docker compose exec -T postgres pg_isready -q -U postgres; do
  sleep 1
  echo "Waiting for PostgreSQL to be ready..."
done
EOF
  fi
}

function prepare_test_environment() {
  echo "Preparing test environment..."

  cd "${base_dir}/../backend"

  # starting cloud function
  docker compose --file="${base_dir}/../cloud-function/docker-compose.yaml" up --build -d

  # stop hasura
  docker compose stop hasura

  # create or replace the test database
  cat << EOF | docker compose exec -T -e "PGPASSWORD=${pgpassword}" postgres sh
dropdb -h localhost -U postgres --if-exists ${postgresql_database}
createdb -h localhost -U postgres ${postgresql_database}
EOF

  connect_hasura_to_test_database

  # apply migrations
  hasura metadata apply # connect hasura to the database
  hasura migrate apply --all-databases
  hasura metadata apply # effectively apply the metadata

  # install dependencies
  echo "Installing dependencies..."
  cd "${base_dir}"
  bun install
}

function wait_for_hasura() {
  cat << EOF | timeout 30s bash
while ! curl -s -o /dev/null http://localhost:8080/healthz; do
  sleep 1
done
EOF
}

# Hasura needs the cloud-function for user sessions and actions
function ensure_cloud_function_is_running() {
  docker compose --file="${base_dir}/../cloud-function/docker-compose.yaml" up -d

  cat << EOF | timeout 60s bash
while ! curl -sf -o /dev/null http://localhost:8090/health; do
  sleep 1
done
EOF
}

function connect_hasura_to_test_database() {
  cd "${base_dir}/../backend"
  POSTGRES_DB=${postgresql_database} docker compose up -d hasura
  wait_for_hasura
}

# without POSTGRES_DB, docker compose falls back to the regular database
function connect_hasura_to_regular_database() {
  echo "Switching Hasura back to the regular database..."
  cd "${base_dir}/../backend"
  env -u POSTGRES_DB docker compose up -d hasura
  wait_for_hasura
}

function test_database_exists() {
  docker compose exec -T postgres psql -U postgres -Atc \
    "select 1 from pg_database where datname = '${postgresql_database}'" \
    | grep -q 1
}

function run_tests() {
  cd "${base_dir}"

  echo "Starting tests..."
  echo ""
  if [ "$keep_test_db" -eq 1 ]; then
    echo -e "${YELLOW}INFO${NC} Hasura will stay connected to the test database."
    echo "     To switch back to the regular database, run:"
    echo ""
    echo "     docker compose down hasura && docker compose up hasura -d"
    echo ""
  fi

  # only this variable, because others, such as NODE_ENV, would change the tests
  local password_reset_secret
  password_reset_secret=$(bun --env-file="${base_dir}/../cloud-function/.env" \
    --print 'process.env.PASSWORD_RESET_SECRET ?? ""')
  PASSWORD_RESET_SECRET="$password_reset_secret" \
    bun --env-file="${base_dir}/../backend/.env" test "${bun_args[@]}"
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0;;
    --quick) quick=1; keep_test_db=1; shift 1;;
    --keep-test-db) keep_test_db=1; shift 1;;
    *)
      # bun test runs in api-tests/ and reads a path only if it starts with ./
      arg_path=$([ -e "$1" ] && realpath "$1" || true)
      if [[ "$arg_path" == "${base_dir}"/* ]]; then
        bun_args+=(".${arg_path#"${base_dir}"}")
      else
        bun_args+=("$1")
      fi
      shift 1;;
  esac
done

check_bash_version
check_bun_installed
ensure_postgres_is_running

if [ "$keep_test_db" -eq 0 ]; then
  trap connect_hasura_to_regular_database EXIT
fi

cd "${base_dir}/../backend"
if [ ! -d "${base_dir}/node_modules" ] \
  || [ "$quick" -eq 0 ] \
  || ! test_database_exists; then
  prepare_test_environment
else
  ensure_cloud_function_is_running
  if ! docker compose exec hasura bash -c '[[ "${PG_DATABASE_URL}" == */test ]]'; then
    connect_hasura_to_test_database
  fi
  echo -e "${YELLOW}INFO${NC} Reusing existing test environment..."
  echo -e "${YELLOW}INFO${NC} Run '$0' without '--quick' option to restart cleanly."
  echo
fi

run_tests
