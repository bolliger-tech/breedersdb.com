import { config } from './config';

const defaultHeaders = {
  'X-Hasura-Admin-Secret': config.HASURA_GRAPHQL_ADMIN_SECRET,
  'X-Hasura-Role': 'user',
  'Content-Type': 'application/json',
};

export const adminHeaders = {
  'X-Hasura-Admin-Secret': config.HASURA_GRAPHQL_ADMIN_SECRET,
};

type GraphQLRequest = {
  query: string;
  variables?: Record<string, unknown>;
  operationName?: string;
};

export async function postRaw(
  request: GraphQLRequest,
  headers: HeadersInit = defaultHeaders,
) {
  const resp = await fetch(config.HASURA_GRAPHQL_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify(request),
  });
  return { json: await resp.json(), resp };
}

export async function post(
  request: GraphQLRequest,
  headers: HeadersInit = defaultHeaders,
) {
  const { json } = await postRaw(request, headers);
  return json;
}

export async function postOrFailRaw(
  request: GraphQLRequest,
  headers: HeadersInit = defaultHeaders,
) {
  const { json, resp } = await postRaw(request, headers);

  if (json.errors) {
    const error =
      json.errors[0].extensions?.internal?.error ?? json.errors[0].message;
    throw new Error('GraphQL error\n' + JSON.stringify(error, null, 2));
  }

  return { json, resp };
}

export async function postOrFail(
  request: GraphQLRequest,
  headers: HeadersInit = defaultHeaders,
) {
  const { json } = await postOrFailRaw(request, headers);

  return json;
}
