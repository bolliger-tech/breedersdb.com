# CLAUDE.md — Backend

The GraphQL API: Hasura GraphQL Engine (v2.x) over PostgreSQL ≥16. **There is no hand-written application code here.** Two things define the API:

- **SQL migrations** ([migrations/Postgres/](migrations/Postgres/)) — schema, functions, triggers, and views.
- **Hasura metadata** ([metadata/](metadata/)) — table tracking, relationships, permissions, actions, REST endpoints, cron triggers.

Logic that can't live in Postgres or Hasura (auth, file handling) goes in the [cloud-function](../cloud-function/).

## Commands

First-time setup is in the [README](README.md).

```bash
docker compose up -d
hasura metadata apply
hasura migrate apply
hasura metadata apply        # applied twice on purpose — ordering deps

scripts/admin-gql.sh '<query>' ['<variables json>']   # query or change data as admin
```

Queries with the admin secret work without the cloud-function; everything that needs a user session requires it.

## Changing the schema

1. Scaffold with `hasura migrate create <name> --database-name Postgres`. Migrations are **forward-only**: fill in `up.sql` and delete the generated `down.sql`.
2. Update the metadata YAML: `metadata/databases/Postgres/tables/` for table tracking, relationships and permissions, `metadata/actions.*` for actions.
3. Put GraphQL descriptions in the metadata (`configuration.comment` / `configuration.column_config.<column>.comment` in the table YAML). Hasura ≥2.51 does not expose Postgres `COMMENT ON` to API consumers.
4. Apply with `hasura migrate apply` and `hasura metadata apply`.
5. Add or adjust the test of the table in [../api-tests/database/](../api-tests/database/), also when only permissions change.
6. Regenerate the frontend's GraphQL types (see the root [CLAUDE.md](../CLAUDE.md)).

CI regenerates the database UML on push; don't run `docs/generate-uml.sh` locally.

## Attributions and Analyze

Analyze reads from **`cached_attributions`**, a table that denormalizes all attribution data. Read [docs/database.md](docs/database.md) before you change attribution or Analyze behavior. To rebuild the table, run the `refresh_cached_attributions` mutation.

## Demo data

Read [docs/demo-data.md](docs/demo-data.md) before you touch `seeds/` or `demo/`, or when `demo_data.test.ts` fails, which means that a migration broke the demo data. Load the seeds only through `demo/load.sh`, never with a bare `hasura seed apply`.

## Tests

The tests are in [../api-tests/](../api-tests/). They run with bun's test runner against a **separate test database** that the script creates and clears.

```bash
../api-tests/run.sh           # full run
../api-tests/run.sh --quick   # reuse the test DB: faster, but not after schema changes; leaves Hasura on the test DB
../api-tests/run.sh ../api-tests/database/cultivars.test.ts   # one file; other args also pass through to `bun test`
```

bun runs the tests without a typecheck. After you change them, run `bun run tsc` in `api-tests/`; CI does too.
