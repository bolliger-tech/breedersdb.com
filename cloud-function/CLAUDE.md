# CLAUDE.md — Cloud Function

A single Google Cloud Function (functions-framework), the **only imperative backend code** in the project. It is Hasura's **auth webhook**, **action handler** and **event handler**, and it stores and serves images and attachments. It is also the read-only MCP server for Claude ([user docs](https://breedersdb.com/docs/api/claude/)). [src/index.ts](src/index.ts) routes by the first URL segment.

## Rules and gotchas

- **Actions and events** are callable only by Hasura: `validateBackendAuth` checks the shared `CLOUD_FUNCTION_SECRET`. [src/actions.ts](src/actions.ts) dispatches actions by name to one file per action in [src/auth/](src/auth/).
- **Status codes:** Hasura accepts only 2xx and 4xx from actions. Throw `ErrorWithStatus`: `handleActions` sends a 5xx as 400 and keeps the original code in `extensions.code`.
- **Actions get the client headers:** set `forward_client_headers: true` on every action in [../backend/metadata/actions.yaml](../backend/metadata/actions.yaml). Hasura's default is `false`, and a handler that reads the session cookie then gets none.
- **Config:** [src/lib/config.ts](src/lib/config.ts) fails on startup if a required env var is missing. When you add a required variable, add the check there, and add the variable to [.env.example](.env.example) and the [create-env-files](../.github/actions/create-env-files/action.yml) action.
- **Outages:** `fetchGraphQL` doesn't throw if Hasura is down; it returns `errors`. Check them before you treat missing data as "not found", and throw `LookupError` (503) if a lookup failed.
- **File names:** the db stores the file name without the folder. Images are in `attribution_values.text_value` (`PHOTO` attributes) or `attribution_values.photo_note`, attachments in `attribution_values.text_value` (`ATTACHMENT` attributes).
- **Attachments:** only an allowlist of extensions is served inline ([ADR 0002](../docs/adr/0002-attachments-content-addressed-and-public.md)).
- **MCP server:** queries from [src/mcp/](src/mcp/) must run with the user's personal access token (`runQuery`), never with `fetchGraphQL`, which sends the admin secret ([ADR 0007](../docs/adr/0007-mcp-server-passes-graphql-through-read-only.md)).
- **MCP guide:** [src/mcp/guide.md](src/mcp/guide.md) tells Claude how to analyze the data. Update it when the data model changes. The API tests run its example queries.
- **MCP server in development:** only Claude Code can reach `http://localhost/api/mcp`. claude.ai and Claude Desktop connect from the servers of Anthropic.

## Commands

This package uses **npm**, unlike the frontend. First-time setup and creating the first user (`InsertUser`) are in the [README](README.md).

```bash
docker compose up --watch --build   # dev on :8090, with mailpit and fake-gcs-server
npm test                            # build + unit tests (node:test, test/*.test.ts against dist/)
./dev/test.sh                       # smoke test of auth, uploads and password reset; prompts for email and password (empty = tester account)
```

- The integration tests of the actions, the auth webhook, uploads, downloads and the MCP server are in [../api-tests/cloud-function](../api-tests/cloud-function/).
- Health: http://localhost:8090/health. Set `LOG_REQUESTS=true` in `.env` to log requests and responses.
- Sent mails land in mailpit (http://localhost:8025). The assets bucket is fake-gcs-server (`localhost:4443`).
