#!/usr/bin/env bash
# Runs a GraphQL query against the local Hasura with the admin secret from
# backend/.env. Usage: admin-gql.sh '<query>' ['<variables json>']
set -euo pipefail

if [[ $# -lt 1 || $# -gt 2 ]]; then
  echo "Usage: $0 '<query>' ['<variables json>']" >&2
  exit 1
fi

env_file="$(dirname "$0")/../.env"
secret=$(grep -E '^HASURA_GRAPHQL_ADMIN_SECRET=' "$env_file" | cut -d= -f2-)
url=${HASURA_URL:-http://localhost/api/hasura/v1/graphql}

jq -n --arg query "$1" --argjson variables "${2:-{\}}" \
  '{query: $query, variables: $variables}' |
  curl -sS "$url" \
    -H 'content-type: application/json' \
    -H "x-hasura-admin-secret: $secret" \
    --data @-
echo
