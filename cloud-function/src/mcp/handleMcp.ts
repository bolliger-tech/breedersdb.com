import * as ff from '@google-cloud/functions-framework';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { validatePersonalAccessToken } from '../auth/validatePersonalAccessToken';
import { LookupError } from '../lib/errors';
import { createServer } from './server';

const mcpHandler = createMcpHandler(
  ({ requestInfo }) => createServer(requestInfo!.headers.get('authorization')!),
  {
    // the tools never change, so an open stream would only block a request slot
    maxSubscriptions: 0,
    onerror: (e) => console.error('MCP error:', e),
  },
);

const handleNodeRequest = toNodeHandler({
  fetch: async (...args) => {
    const response = await mcpHandler.fetch(...args);
    // the SDK sets no-cache on streams, which still allows to store them
    response.headers.set('Cache-Control', 'no-store');
    return response;
  },
});

export async function handleMcp(req: ff.Request, res: ff.Response) {
  let auth;
  try {
    auth = await validatePersonalAccessToken(req.headers.authorization);
  } catch (e) {
    if (!(e instanceof LookupError)) {
      throw e;
    }
    return res
      .status(503)
      .set('Cache-Control', 'no-store')
      .send(
        'Service Unavailable: The personal access token could not be checked. ' +
          'It may still be valid. Try again later.',
      );
  }
  if (!auth) {
    return res
      .status(401)
      .set('Cache-Control', 'no-store')
      .send(
        'Unauthorized: The personal access token is missing, invalid or expired. ' +
          'Send a valid one in the header "Authorization: Bearer <token>".',
      );
  }

  return handleNodeRequest(req, res, req.body);
}
