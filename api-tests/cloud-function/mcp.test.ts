import { test, describe, expect, beforeAll, afterAll } from 'bun:test';
import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import { config } from '../config';
import { adminHeaders, postOrFail } from '../fetch';
import {
  createNoisePng,
  createRotatedJpeg,
  createSignedInUser,
  deleteUser,
  getJpegSize,
  sha256,
  uniqueFile,
  uniqueJpeg,
  upload,
  type AssetType,
} from './helpers';

const MCP_URL = `${config.ASSETS_URL}/mcp`;

const user = { email: 'mcp@breedersdb.com', password: 'Asdfasdf1!' };
const MAX_RESULT_LENGTH = 150_000;
const ORCHARD_PREFIX = 'MCP test orchard ';
const ORCHARD_PATTERN = `${ORCHARD_PREFIX}%`;
const ORCHARD_COUNT = 200;

let cookie: string;
let pat: string;
let client: Client;

async function createPat(name: string) {
  const { data } = await postOrFail(
    {
      query: /* GraphQL */ `
        mutation CreatePersonalAccessToken($name: citext!) {
          CreatePersonalAccessToken(object: { name: $name }) {
            id
            token
          }
        }
      `,
      variables: { name },
    },
    { Cookie: cookie },
  );
  return data.CreatePersonalAccessToken as { id: number; token: string };
}

async function deleteOrchards() {
  await postOrFail(
    {
      query: /* GraphQL */ `
        mutation DeleteOrchards($name: citext!) {
          delete_orchards(where: { name: { _like: $name } }) {
            affected_rows
          }
        }
      `,
      variables: { name: ORCHARD_PATTERN },
    },
    adminHeaders,
  );
}

async function connect(mode: 'legacy' | 'auto') {
  const newClient = new Client(
    { name: 'api-tests', version: '1.0.0' },
    { versionNegotiation: { mode } },
  );
  await newClient.connect(
    new StreamableHTTPClientTransport(new URL(MCP_URL), {
      requestInit: { headers: { Authorization: `Bearer ${pat}` } },
    }),
  );
  return newClient;
}

beforeAll(async () => {
  await deleteOrchards();
  await postOrFail(
    {
      query: /* GraphQL */ `
        mutation InsertOrchards($objects: [orchards_insert_input!]!) {
          insert_orchards(objects: $objects) {
            affected_rows
          }
        }
      `,
      variables: {
        objects: Array.from({ length: ORCHARD_COUNT }, (_, i) => ({
          name: ORCHARD_PREFIX + i,
        })),
      },
    },
    adminHeaders,
  );

  cookie = await createSignedInUser(user);
  pat = (await createPat('mcp')).token;

  client = await connect('legacy');
});

afterAll(async () => {
  await client.close();
  await deleteUser(user);
  await deleteOrchards();
});

type Content = { type: string; text: string; data: string; mimeType: string };

async function callTool(name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  const content = result.content as Content[];
  expect(content).toHaveLength(1);
  return { isError: result.isError ?? false, ...content[0] };
}

async function callToolOrFail(name: string, args?: Record<string, unknown>) {
  const result = await callTool(name, args);
  if (result.isError) {
    throw new Error(result.text);
  }
  return result;
}

async function query(query: string, variables?: Record<string, unknown>) {
  const { text } = await callToolOrFail('query', { query, variables });
  return JSON.parse(text).data;
}

async function expectToolError(
  name: string,
  args: Record<string, unknown>,
  message: string | RegExp,
) {
  const result = await callTool(name, args);
  expect(result.text).toMatch(message);
  expect(result.isError).toBe(true);
}

describe('authentication', () => {
  const listTools = (headers: Record<string, string>) =>
    fetch(MCP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...headers,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });

  async function expectUnauthorized(headers: Record<string, string>) {
    const resp = await listTools(headers);
    expect(await resp.text()).toStartWith('Unauthorized: ');
    expect(resp.status).toBe(401);
  }

  test('a valid personal access token is accepted', async () => {
    const resp = await listTools({ Authorization: `Bearer ${pat}` });
    expect(resp.status).toBe(200);
    expect(resp.headers.get('cache-control')).toBe('no-store');
  });

  test('no credentials', () => expectUnauthorized({}));

  test('a valid cookie without a token', () =>
    expectUnauthorized({ Cookie: cookie }));

  test('an invalid token, even with a valid cookie', () =>
    expectUnauthorized({
      Cookie: cookie,
      Authorization: `Bearer ${pat.slice(0, -1)}`,
    }));

  test('an expired token', async () => {
    const { id, token } = await createPat('expired');
    await postOrFail(
      {
        query: /* GraphQL */ `
          mutation ExpireToken($id: Int!) {
            update_user_tokens_by_pk(
              pk_columns: { id: $id }
              _set: { expires: "2020-01-01T00:00:00Z" }
            ) {
              id
            }
          }
        `,
        variables: { id },
      },
      adminHeaders,
    );
    await expectUnauthorized({ Authorization: `Bearer ${token}` });
  });
});

test('there are exactly four tools, all marked as read-only', async () => {
  const { tools } = await client.listTools();
  expect(tools.map((tool) => tool.name).sort()).toEqual([
    'describe_schema',
    'get_file',
    'get_guide',
    'query',
  ]);
  expect(tools.every((tool) => tool.annotations?.readOnlyHint)).toBe(true);
});

// the other tests use the protocol with the initialize handshake
test('clients with the stateless protocol are supported', async () => {
  const statelessClient = await connect('auto');
  expect(statelessClient.getNegotiatedProtocolVersion()).toBe('2026-07-28');
  const { tools } = await statelessClient.listTools();
  expect(tools).toHaveLength(4);
  await statelessClient.close();
});

describe('query', () => {
  const orchardCount = async () => {
    const data = await query(
      /* GraphQL */ `
        query OrchardCount($name: citext!) {
          orchards_aggregate(where: { name: { _like: $name } }) {
            aggregate {
              count
            }
          }
        }
      `,
      { name: ORCHARD_PATTERN },
    );
    return data.orchards_aggregate.aggregate.count;
  };

  test('returns data and accepts variables', async () => {
    expect(await orchardCount()).toBe(ORCHARD_COUNT);
  });

  const mutation = /* GraphQL */ `
    mutation Insert {
      insert_orchards_one(object: { name: "${ORCHARD_PREFIX}new" }) {
        id
      }
    }
  `;

  test.each([
    ['a mutation', mutation],
    ['a query and a mutation', `query Read { orchards { id } } ${mutation}`],
    ['a subscription', 'subscription { orchards { id } }'],
  ])('rejects %s', async (_, document) => {
    await expectToolError(
      'query',
      { query: document },
      'Only queries are allowed',
    );
    expect(await orchardCount()).toBe(ORCHARD_COUNT);
  });

  test('rejects invalid GraphQL', () =>
    expectToolError('query', { query: 'query {' }, 'Syntax Error'));

  test('runs as the user, not as admin', async () => {
    const { Me } = await query('{ Me { user { email } } }');
    expect(Me.user.email).toBe(user.email);

    await expectToolError(
      'query',
      { query: '{ users { password_hash } }' },
      "field 'password_hash' not found",
    );
  });

  test('a too large result is rejected, but can be fetched in pages', async () => {
    const fields = Array.from({ length: 40 }, (_, i) => `n${i}: name`);
    const document = `
      query Orchards($name: citext!, $limit: Int, $offset: Int) {
        orchards(
          where: { name: { _like: $name } }
          order_by: { id: asc }
          limit: $limit
          offset: $offset
        ) { id ${fields.join(' ')} }
      }
    `;

    await expectToolError(
      'query',
      { query: document, variables: { name: ORCHARD_PATTERN } },
      new RegExp(
        `\\d{6,} characters, the limit is ${MAX_RESULT_LENGTH}.*"limit" and "offset"`,
      ),
    );

    const ids = new Set<number>();
    for (let offset = 0; offset < ORCHARD_COUNT; offset += 50) {
      const page = await query(document, {
        name: ORCHARD_PATTERN,
        limit: 50,
        offset,
      });
      page.orchards.forEach(({ id }: { id: number }) => ids.add(id));
    }
    expect(ids.size).toBe(ORCHARD_COUNT);
  });
});

describe('describe_schema', () => {
  test('lists the query fields', async () => {
    const { text } = await callToolOrFail('describe_schema');
    expect(text.split('\n')).toContain('cultivars: [cultivars!]!');
  });

  test('describes only the requested types', async () => {
    const { text } = await callToolOrFail('describe_schema', {
      types: ['cultivars', 'cultivars_bool_exp'],
    });
    expect(text).toContain('type cultivars {');
    expect(text).toContain('input cultivars_bool_exp {');
    expect(text).not.toContain('type plants {');
  });

  test('unknown type', () =>
    expectToolError(
      'describe_schema',
      { types: ['cultivars', 'unicorns'] },
      'Unknown types: unicorns',
    ));
});

test('every example query of the guide runs', async () => {
  const { text } = await callToolOrFail('get_guide');
  const examples = [...text.matchAll(/```graphql\n(.*?)```/gs)];
  expect(examples.length).toBeGreaterThan(0);
  for (const [, example] of examples) {
    await query(example);
  }
});

describe('get_file', () => {
  async function uploadFile(
    type: AssetType,
    file: Buffer<ArrayBuffer>,
    clientFileName: string,
  ) {
    const resp = await upload(type, file, clientFileName, {
      Authorization: `Bearer ${pat}`,
    });
    expect(resp.status).toBe(200);
    return ((await resp.json()) as { fileName: string }).fileName;
  }

  async function expectJpeg(fileName: string) {
    const result = await callToolOrFail('get_file', { file_name: fileName });
    expect(result.type).toBe('image');
    expect(result.mimeType).toBe('image/jpeg');
    expect(result.data).toStartWith('/9j/'); // the magic bytes of JPEG
    expect(result.data.length).toBeLessThanOrEqual(MAX_RESULT_LENGTH);
    return Buffer.from(result.data, 'base64');
  }

  test('a photo', async () => {
    await expectJpeg(
      await uploadFile('images', await uniqueJpeg(), 'photo.jpg'),
    );
  });

  test.each(['images', 'attachments'] as const)(
    'a rotated JPEG in %s is turned upright',
    async (type) => {
      const jpeg = await expectJpeg(
        await uploadFile(type, await createRotatedJpeg(), 'rotated.jpg'),
      );
      const { width, height } = getJpegSize(jpeg);
      expect(height).toBeGreaterThan(width);
    },
  );

  test('a JPEG attachment', async () => {
    await expectJpeg(
      await uploadFile('attachments', await uniqueJpeg(), 'a.jpg'),
    );
  });

  test('a PNG attachment', async () => {
    await expectJpeg(
      await uploadFile('attachments', createNoisePng(1), 'a.png'),
    );
  });

  test('a large image is reduced to the size limit', async () => {
    await expectJpeg(
      await uploadFile('attachments', createNoisePng(1600), 'large.png'),
    );
  });

  test('a link to a PDF', async () => {
    const fileName = await uploadFile('attachments', uniqueFile(), 'a.pdf');
    const { text } = await callToolOrFail('get_file', { file_name: fileName });
    expect(new URL(text).pathname).toBe(`/api/assets/attachments/${fileName}`);
    expect(new URL(text).searchParams.get('file')).toBe(fileName);
  });

  test.each(['.jpg', '.pdf'])('an unknown %s file', (ext) =>
    expectToolError(
      'get_file',
      { file_name: sha256(uniqueFile()) + ext },
      'File not found',
    ),
  );

  test.each(['photo.jpg', '../images/x.jpg'])('invalid name %s', (fileName) =>
    expectToolError('get_file', { file_name: fileName }, 'Invalid file name'),
  );
});
