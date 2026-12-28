import { LookupError } from '../lib/errors';
import { fetchGraphQL } from '../lib/fetch';
import { UserTokenQuery } from '../queries';

const MAX_TOKEN_ID = 2 ** 31 - 1; // the db column is a 32-bit integer

/**
 * @returns null if there is no token with this id
 * @throws {LookupError} if Hasura can't tell whether the token exists
 */
export async function getUserToken(tokenId: number) {
  // Hasura answers with an error if the id is out of range, which would look
  // like a failed lookup
  if (tokenId < 1 || tokenId > MAX_TOKEN_ID) {
    return null;
  }

  const result = await fetchGraphQL({
    query: UserTokenQuery,
    variables: {
      token_id: tokenId,
    },
  });
  if (result.errors) {
    throw new LookupError('Failed to look up the token');
  }
  return result.data.user_tokens_by_pk;
}
