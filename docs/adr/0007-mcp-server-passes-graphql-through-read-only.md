# The MCP server passes GraphQL through and is read-only only at the MCP level

The MCP server lets Claude analyze the data of an instance. It is a route of the cloud-function (`/api/mcp`) and offers one generic tool that runs any GraphQL query, next to tools for the domain guide, the schema and files. It sends each query to Hasura with the personal access token (PAT) of the user, never with the admin secret, so Hasura enforces the same permissions as for every other client. The server parses each GraphQL document and rejects mutations and subscriptions.

## Consequences

- Claude sees everything that a signed-in user sees, including author names and the email addresses of users.
- Only the MCP server is read-only. The PAT that the user stores in Claude can still write through the GraphQL API, so a leaked PAT gives write access.
- Hasura has no general "group by". Grouping per entity uses nested aggregates, grouping by author or year needs one alias per group, and Claude must sort by the aggregate of a single attribute itself.
- Too large results are rejected with an error that tells Claude to paginate. They are never cut silently, because statistics on partial data would be wrong.

## Considered Options

- **Read-only SQL**: rejected. It is more powerful for aggregations, but needs its own database role, allowlist and authentication next to the ones that Hasura already has.
- **Fixed tools** (such as "aggregate attribute"): rejected, because analysis questions are open-ended and a fixed set would always lack one.
- **Running saved analyses**: rejected for now, because the logic that turns their filters into queries exists only in the frontend.
- **OAuth instead of a PAT**: postponed, because it needs an authorization server with a consent page and refresh tokens. PATs already exist.
- **A Hasura role without write permissions for PATs**: not done, to keep the first version small.
- **Reaching the MCP server through a Hasura action or REST endpoint**: rejected, because Hasura wraps the response in a GraphQL result, which MCP clients cannot read.
