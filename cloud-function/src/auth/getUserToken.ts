import { LookupError } from '../lib/errors';
import { fetchGraphQL } from '../lib/fetch';
import { UserTokenQuery } from '../queries';

// the db column is a 32-bit integer, generated from 1 upwards
const MIN_TOKEN_ID = 1;
const MAX_TOKEN_ID = 2 ** 31 - 1;

/**
 * @returns null if there is no token with this id
 * @throws {LookupError} if Hasura can't tell whether the token exists
 */
export async function getUserToken(tokenId: number) {
  // Hasura answers with an error if the id doesn't fit the column, which would
  // look like a failed lookup
  if (tokenId < MIN_TOKEN_ID || tokenId > MAX_TOKEN_ID) {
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
