# Demo data

Realistic, breeder-approved example data (glossary: _demo data_, not "seeds") for the deployed demo instance and the docs.

- [seeds/Postgres/](../seeds/Postgres/) — the data as plain SQL with explicit IDs (label IDs derive from them). Edit it by hand. It excludes users, tokens and the lookup tables the migrations fill. Never run a bare `hasura seed apply`: always load via `load.sh`.
- [demo/assets/](../demo/assets/) — the photos and attachments it references, laid out like the bucket (`images/`, `attachments/`).
- [demo/load.sh](../demo/load.sh) — runs [demo/reset.sql](../demo/reset.sql) (truncates every `public` table except a keep list) and the seed in one transaction. Refuses unless the target database is named `demo` or `test` and its migrations match the local ones.
- [demo/run.sh](../demo/run.sh) — local demo: Hasura on the `demo` database, cloud-function on `demo-bucket` (preloaded from `demo/assets`, so the monthly prune can't delete dev files), then `load.sh` and the `tester@breedersdb.com` user.
- The deployed demo is reset by `ansible/reset-demo.yaml` in the deploy repo, which calls `load.sh` and rsyncs `demo/assets`.

A migration that breaks the demo data fails [api-tests/database/demo_data.test.ts](../../api-tests/database/demo_data.test.ts): then fix the SQL in `seeds/Postgres/` (and update the expected counts when you add data).
