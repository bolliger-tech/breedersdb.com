import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { McpServer, type CallToolResult } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { getFile } from './getFile';
import { MAX_RESULT_LENGTH } from './maxResultLength';
import { runQuery } from './runQuery';
import { describeSchema } from './describeSchema';

// tsc doesn't copy it to dist/
const GUIDE = readFileSync(join(__dirname, '../../src/mcp/guide.md'), 'utf-8');

const annotations = { readOnlyHint: true, openWorldHint: false };

/**
 * @param authorization the Authorization header with the personal access token
 *   of the user
 */
export function createServer(authorization: string) {
  const server = new McpServer(
    { name: 'breedersdb', title: 'BreedersDB', version: '1.0.0' },
    {
      instructions:
        'Read-only access to the plant breeding data of a BreedersDB instance. ' +
        'Call get_guide before the first query: it explains the data model and how to analyze it correctly.',
    },
  );

  server.registerTool(
    'get_guide',
    {
      title: 'Get guide',
      description:
        'Explains the data model of BreedersDB, the rules for correct statistics, and gives example queries. Read it before you use the other tools.',
      annotations,
    },
    () => createTextResult(GUIDE),
  );

  server.registerTool(
    'describe_schema',
    {
      title: 'Describe schema',
      description:
        'Describes the GraphQL schema. Without type names, it lists the fields of the query root. With type names, it returns the definitions of these types, for example "cultivars" (fields) or "cultivars_bool_exp" (filters).',
      inputSchema: z.object({
        types: z
          .array(z.string())
          .optional()
          .describe('Names of GraphQL types'),
      }),
      annotations,
    },
    async ({ types }) =>
      createTextResultOrSizeError(
        await describeSchema(authorization, types),
        'Request fewer types at once.',
      ),
  );

  server.registerTool(
    'query',
    {
      title: 'Run query',
      description: `Runs a GraphQL query and returns the JSON result. Mutations and subscriptions are rejected. Results of more than ${MAX_RESULT_LENGTH} characters are rejected too. Prefer aggregates over raw rows.`,
      inputSchema: z.object({
        query: z.string().describe('A GraphQL document with one query'),
        variables: z.record(z.string(), z.unknown()).optional(),
      }),
      annotations,
    },
    async ({ query, variables }) => {
      const { json, hasErrors } = await runQuery(
        authorization,
        query,
        variables,
      );
      return createTextResultOrSizeError(
        json,
        'Fetch the data in pages: use "limit" and "offset" with an "order_by" on a unique field such as "id", and fetch all pages before you calculate statistics. Or request fewer fields, or use aggregates.',
        hasErrors,
      );
    },
  );

  server.registerTool(
    'get_file',
    {
      title: 'Get file',
      description:
        'Returns a photo, a photo note or an image attachment as an image, and a link to any other attachment.',
      inputSchema: z.object({
        file_name: z
          .string()
          .describe(
            'The stored file name: "text_value" of a PHOTO or ATTACHMENT attribute, or "photo_note"',
          ),
      }),
      annotations,
    },
    async ({ file_name }) => {
      const file = await getFile(file_name);
      return 'url' in file
        ? createTextResult(file.url)
        : {
            content: [
              {
                type: 'image',
                data: file.jpegBase64,
                mimeType: 'image/jpeg',
              },
            ],
          };
    },
  );

  return server;
}

function createTextResult(text: string, isError = false): CallToolResult {
  return { content: [{ type: 'text', text }], isError };
}

// never cut a result: statistics on incomplete data would be wrong
function createTextResultOrSizeError(
  text: string,
  advice: string,
  isError = false,
) {
  return text.length > MAX_RESULT_LENGTH
    ? createTextResult(
        `The result is too large: ${text.length} characters, the limit is ${MAX_RESULT_LENGTH}. Nothing was returned. ${advice}`,
        true,
      )
    : createTextResult(text, isError);
}
