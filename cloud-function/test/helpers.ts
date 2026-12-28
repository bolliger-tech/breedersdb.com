import type { TestContext } from 'node:test';

export const failedLookup = { errors: [{ message: 'database unavailable' }] };
export const unknownToken = { data: { user_tokens_by_pk: null } };
export const authorization = 'Bearer 000000000001secret';

export const getCookie = (tokenId: number) =>
  `breedersdb.id.token=${tokenId}.secret; breedersdb.user={"id":7,"email":"a@example.com"}`;

/**
 * @param responses the response bodies of Hasura by operation name
 * @returns the names of the operations that were sent to Hasura
 */
export function mockHasura(t: TestContext, responses: Record<string, unknown>) {
  const sentOperations: string[] = [];
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async (_url: string, init: any) => {
    const name = JSON.parse(init.body).query.match(
      /(?:query|mutation) (\w+)/,
    )[1];
    sentOperations.push(name);
    return Response.json(
      responses[name] ?? { errors: [{ message: `${name} is not mocked` }] },
    );
  });
  return sentOperations;
}

export async function getResponse(
  handler: (req: any, res: any) => unknown,
  req: unknown,
) {
  const response: { status: number; body: any } = { status: 200, body: null };
  const res = {
    status(code: number) {
      response.status = code;
      return res;
    },
    set: () => res,
    setHeader: () => res,
    send(body: unknown) {
      response.body = body;
      return res;
    },
  };
  await handler(req, res);
  return response;
}
