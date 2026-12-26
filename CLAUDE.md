# CLAUDE.md

BreedersDB is a PWA for plant breeding (fruit trees): field data collection, plant trait assessment, and cross planning. It is a monorepo of independent services. **Read the CLAUDE.md of a service before you work in its directory:**

- [frontend/CLAUDE.md](frontend/CLAUDE.md) — Quasar (Vue 3 + Vite + TS) PWA
- [backend/CLAUDE.md](backend/CLAUDE.md) — Hasura GraphQL over PostgreSQL
- [cloud-function/CLAUDE.md](cloud-function/CLAUDE.md) — Google Cloud Function (auth, authz, images, attachments)
- [print-bridge/CLAUDE.md](print-bridge/CLAUDE.md) — local printer HTTP service (mock + protocol)

## How the services fit together

In development, open everything through nginx on `localhost:80`; [backend/dev-nginx.conf](backend/dev-nginx.conf) has the routes. `/api/internal` is private: only Hasura calls it, for the auth webhook and actions. The browser calls the **print bridge** directly, because it runs on the user's machine.

**Start order:** cloud-function, backend, frontend. Nginx needs the cloud-function to be reachable when it starts. If you started the backend first, run `docker compose up -d` in `backend/` again. If you restarted the cloud-function container, run `docker exec nginx nginx -s reload`.

**Shared secrets:** `CLOUD_FUNCTION_SECRET` must match in `backend/.env` and `cloud-function/.env`. `HASURA_GRAPHQL_ADMIN_SECRET` must match in the same two files and in the `x-hasura-admin-secret` header in `frontend/tsconfig.json`.

**GraphQL types:** after any backend schema change (migration or metadata), run `bun --bun run graphql:output` in `frontend/` with the backend running. Stale types are the usual cause of frontend type errors after a backend change.

## Tests

- **Unit tests** are in each service and need no running services.
- **API tests** are in [api-tests/](api-tests/) and check the running API: `database/` for the schema, triggers and permissions, `cloud-function/` for auth and assets. Run them with `./api-tests/run.sh` ([options](backend/CLAUDE.md#tests)).
- **E2e tests** are in [frontend/e2e/](frontend/e2e/) and drive the UI on the running stack.

## Domain model

Use the terms of [GLOSSARY.md](GLOSSARY.md). Before you change something that an ADR in [docs/adr/](docs/adr/) covers, read that ADR.

Breeding entities form a hierarchy: `crossing` → `lot` → `cultivar` → `plant_group` → `plant` (plus `plant_row`, `orchard`, `rootstock`, `grafting`, `mother_plant`, `pollen`). Typed `attribute`s are grouped into `attribution_form`s and recorded as `attribution`s against entities. The **Analyze** feature filters and aggregates attributions.

## Git

- Commit each verified step. On `main`, branch first (`fix/<topic>`, `feat/<topic>`, …).
- The pre-commit hook formats staged files with Prettier. It needs `bun install` in the repo root.

## Coding standards

Before reviewing a diff or addressing review comments, read [CODING_STANDARDS.md](CODING_STANDARDS.md).

## Agent skills

- **Issue tracker:** GitHub issues, through the `gh` CLI. Read [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md) before you work with issues or PRs.
- **Triage labels:** [docs/agents/triage-labels.md](docs/agents/triage-labels.md) maps the triage roles to our labels.
- **Domain docs:** single-context. [docs/agents/domain.md](docs/agents/domain.md) says how to use the glossary and the ADRs.
