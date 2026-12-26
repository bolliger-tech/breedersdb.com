# CLAUDE.md

BreedersDB is a PWA for plant breeding (fruit trees): field data collection, plant trait assessment, and cross planning. It is a monorepo of independent services. **Read the CLAUDE.md of a service before you work in its directory:**

- [frontend/CLAUDE.md](frontend/CLAUDE.md) — Quasar (Vue 3 + Vite + TS) PWA
- [backend/CLAUDE.md](backend/CLAUDE.md) — Hasura GraphQL over PostgreSQL
- [cloud-function/CLAUDE.md](cloud-function/CLAUDE.md) — Google Cloud Function (auth, authz, images, attachments)
- [print-bridge/CLAUDE.md](print-bridge/CLAUDE.md) — local printer HTTP service (mock + protocol)

## How the services fit together

In development, nginx ([backend/dev-nginx.conf](backend/dev-nginx.conf)) serves everything on `localhost:80`:

| Path            | Target                 | Notes                                            |
| --------------- | ---------------------- | ------------------------------------------------ |
| `/api/hasura`   | Hasura                 | GraphQL at `/v1/graphql`, admin UI at `/console` |
| `/api/internal` | cloud-function `:8090` | Private; Hasura's auth webhook and actions       |
| `/api/assets`   | cloud-function `:8090` | Public; images and attachments                   |
| `/*`            | frontend `:9200`       | The PWA                                          |

The browser calls the **print bridge** directly, not through nginx: it runs on the user's machine.

**Start order:** cloud-function, backend, frontend. Nginx needs the cloud-function to be reachable when it starts. If you started the backend first, run `docker compose up -d` in `backend/` again. If you restarted the cloud-function container, run `docker exec nginx nginx -s reload`.

**Shared secrets:** `CLOUD_FUNCTION_SECRET` must match in `backend/.env` and `cloud-function/.env`. `HASURA_GRAPHQL_ADMIN_SECRET` must match in the same two files and in the `x-hasura-admin-secret` header in `frontend/tsconfig.json`.

**GraphQL types:** the frontend's types are generated from the live Hasura schema. After any backend schema change (migration or metadata), run `bun --bun run graphql:output` in `frontend/` with the backend running. Stale types are the usual cause of frontend type errors after a backend change.

## Tests

| Level      | Where                                                    | Checks                                                                                                       |
| ---------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Unit       | in each service: `frontend/src/`, `cloud-function/test/` | The code of one service, without running services                                                            |
| API        | [api-tests/](api-tests/)                                 | The running API: `database/` (schema, triggers, permissions, demo data) and `cloud-function/` (auth, assets) |
| End to end | [frontend/e2e/](frontend/e2e/)                           | The UI of the frontend on the running stack                                                                  |

Run the API tests with `./api-tests/run.sh`. The options are in [backend/CLAUDE.md](backend/CLAUDE.md#tests).

## Domain model

Use the terms of [GLOSSARY.md](GLOSSARY.md). Before you change something that an ADR in [docs/adr/](docs/adr/) covers, read that ADR.

Breeding entities form a hierarchy: `crossing` → `lot` → `cultivar` → `plant_group` → `plant` (plus `plant_row`, `orchard`, `rootstock`, `grafting`, `mother_plant`, `pollen`). Typed `attribute`s are grouped into `attribution_form`s and recorded as `attribution`s against entities. The **Analyze** feature filters and aggregates attributions.

## Git

- Commit each verified step. On `main`, branch first (`fix/<topic>`, `feat/<topic>`, …).
- The pre-commit hook formats staged files with Prettier. It needs `bun install` in the repo root.

## Coding standards

Before reviewing a diff or addressing review comments, read [CODING_STANDARDS.md](CODING_STANDARDS.md).

## Agent skills

### Issue tracker

Issues are tracked as GitHub issues, using the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage roles (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), applied as GitHub labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: root `GLOSSARY.md` + `docs/adr/`. See `docs/agents/domain.md`.
