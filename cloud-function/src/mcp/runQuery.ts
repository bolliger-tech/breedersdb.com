import { Kind, OperationTypeNode, parse } from 'graphql';
import { config } from '../lib/config';
import { fetchWithRetry } from '../lib/fetch';

/**
 * Runs a query with the permissions of the user. Don't use fetchGraphQL() here:
 * it sends the admin secret.
 */
export async function runQuery(
  authorization: string,
  query: string,
  variables?: Record<string, unknown>,
) {
  assertReadOnly(query);

  const response = await fetchWithRetry(config.HASURA_GRAPHQL_URL, {
    method: 'POST',
    headers: { Authorization: authorization },
    body: JSON.stringify({ query, variables }),
  });
  // return the original text, as parsing would round large numbers
  const json = await response.text();
  return { json, hasErrors: 'errors' in JSON.parse(json) };
}

function assertReadOnly(query: string) {
  const isReadOnly = parse(query).definitions.every(
    (definition) =>
      definition.kind !== Kind.OPERATION_DEFINITION ||
      definition.operation === OperationTypeNode.QUERY,
  );
  if (!isReadOnly) {
    throw new Error(
      'Only queries are allowed. This server is read-only, so it rejects mutations and subscriptions.',
    );
  }
}
