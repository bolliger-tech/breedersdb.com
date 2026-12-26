# BreederDB - Backend

GraphQL API for BreederDB, built with [Hasura](https://hasura.io/docs/latest).

## Getting Started

1. Install:

   - [Docker](https://www.docker.com/) with [Docker
     Compose V2](https://docs.docker.com/compose/)
   - [Hasura CLI](https://hasura.io/docs/latest/hasura-cli/install-hasura-cli/)
   - [bun.sh](https://bun.sh/) (optional, for running tests)

1. Create `.env`:

   ```bash
   cp .env.example .env
   ```

1. Set `HASURA_GRAPHQL_ADMIN_SECRET` in `.env`. Ensure it matches the `.env` of the frontend. Also set `CLOUD_FUNCTION_SECRET` and ensure it matches the `.env` of the cloud-function.

1. Run:

   ```bash
   docker-compose up -d
   hasura metadata apply
   hasura migrate apply
   hasura metadata apply
   ```

1. Visit [Hasura Console](http://localhost/api/hasura/console) (admin secret in `.env`)

1. Run the [cloud-function](../cloud-function/README.md) for authentication to work (not needed if you only run queries with the admin-secret).

## Demo data

Realistic, breeder-approved example data for the demo instance and the
documentation (see [GLOSSARY.md](../GLOSSARY.md)). Bring up a local demo on its
own database (`demo`) and bucket (`demo-bucket`), leaving your dev data untouched:

```bash
./demo/run.sh
```

Log in with `tester@breedersdb.com` / `Asdfasdf.1`. Every run resets the demo
data; users survive. Switch back to your dev database and bucket with
`./demo/run.sh --switch-back`.
For a completely fresh demo database, run
`docker compose exec postgres dropdb -U postgres demo` first.

The deployed demo is reset with the `reset-demo.yaml` play of the deploy repo.

## Database & Schema

See [database.md](./docs/database.md).

## Tests

Test the GraphQL API ([api-tests](../api-tests)) with [bun.sh](https://bun.sh/)'s test runner
([jest](https://jestjs.io/) compatible). Uses a separate test database, which is
created / cleared by the test script.

```bash
# regular test run
../api-tests/run.sh

# reuse the test database
../api-tests/run.sh --quick

# help
../api-tests/run.sh --help
```
