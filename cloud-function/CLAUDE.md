# CLAUDE.md — Cloud Function

A single Google Cloud Function (functions-framework), the **only imperative backend code** in the project. It is Hasura's **auth webhook**, **action handler** and **event handler**, and it stores and serves images and attachments. [src/index.ts](src/index.ts) routes by the first URL segment.

## Rules and gotchas

- **Actions and events** are callable only by Hasura: `validateBackendAuth` checks the shared `CLOUD_FUNCTION_SECRET`. [src/actions.ts](src/actions.ts) dispatches actions by name to one file per action in [src/auth/](src/auth/).
- **Status codes:** Hasura accepts only 2xx and 4xx from actions. Throw `ErrorWithStatus` with a 4xx code.
- **`forward_client_headers: true`** in [../backend/metadata/actions.yaml](../backend/metadata/actions.yaml) passes the browser's `Cookie` and `Authorization` headers to the action. Set it only if the handler reads `ctx.req.headers`, e.g. to validate the session cookie. To get only the caller's id or role, use `ctx.sessionVariables`, which Hasura always sends.
- **Config:** [src/lib/config.ts](src/lib/config.ts) fails on startup if a required env var is missing. Add the check there when you add a required variable.
- **File names:** the db stores the file name without the folder. Images are in `attribution_values.text_value` (`PHOTO` attributes) or `attribution_values.photo_note`, attachments in `attribution_values.text_value` (`ATTACHMENT` attributes).
- **Attachments:** only an allowlist of extensions is served inline ([ADR 0002](../docs/adr/0002-attachments-content-addressed-and-public.md)).

## Commands

This package uses **npm**, unlike the frontend. First-time setup and creating the first user (`InsertUser`) are in the [README](README.md).

```bash
docker compose up --watch --build   # dev on :8090, with mailpit and fake-gcs-server
npm test                            # build + unit tests (node:test, test/*.test.ts against dist/)
./dev/test.sh                       # smoke test of auth, uploads and password reset; prompts for email and password (empty = tester account)
```

- After a restart of the container, run `docker exec nginx nginx -s reload`.
- Health: http://localhost:8090/health. Set `LOG_REQUESTS=true` in `.env` to log requests and responses.
- Sent mails land in mailpit (http://localhost:8025). The assets bucket is fake-gcs-server (`localhost:4443`).
