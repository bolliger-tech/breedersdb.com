import { hashToken, timingSafeEqual } from '../lib/crypto';
import { UserTokenQuery } from '../queries';
import { fetchGraphQL } from '../lib/fetch';
import { splitPersonalAccessToken } from '../lib/personalAccessToken';

export const LOG_ACCESS_EVERY_SECONDS = 15;

const MAX_TOKEN_ID = 2 ** 31 - 1; // the db column is a 32-bit integer

type PersonalAccessTokenAuth = {
  userId: number;
  dbToken: {
    id: number;
    name: string;
    user_id: number;
    type: string;
    last_verify: string | null;
    expires: string | null;
  };
};

export class TokenLookupError extends Error {}

// validates requests using personal access tokens from Authorization header
export async function validatePersonalAccessToken(
  authorizationHeader: string | undefined,
): Promise<PersonalAccessTokenAuth | null> {
  try {
    return await validatePersonalAccessTokenOrThrow(authorizationHeader);
  } catch (e) {
    if (e instanceof TokenLookupError) {
      return null;
    }
    throw e;
  }
}

/**
 * @throws {TokenLookupError} if Hasura can't tell whether the token exists
 */
export async function validatePersonalAccessTokenOrThrow(
  authorizationHeader: string | undefined,
): Promise<PersonalAccessTokenAuth | null> {
  if (!authorizationHeader) {
    return null;
  }

  // Extract token from "Bearer <token>" format
  const bearerMatch = authorizationHeader.match(/^Bearer\s+(.+)$/i);
  if (!bearerMatch || !bearerMatch[1]) {
    return null;
  }

  const pat = bearerMatch[1].trim();
  const parts = splitPersonalAccessToken(pat);
  if (!parts) {
    return null;
  }
  const { tokenId, token } = parts;
  if (tokenId > MAX_TOKEN_ID) {
    return null;
  }

  const result = await fetchGraphQL({
    query: UserTokenQuery,
    variables: {
      token_id: tokenId,
    },
  });
  if (result.errors) {
    throw new TokenLookupError('Failed to look up the personal access token');
  }

  const dbToken = result.data.user_tokens_by_pk;
  if (!dbToken) {
    return null;
  }

  if (dbToken.type !== 'pat') {
    return null;
  }

  if (dbToken.expires) {
    const expiresAt = new Date(dbToken.expires);
    const now = new Date();
    if (now > expiresAt) {
      return null;
    }
  }

  const tokenHash = hashToken(token);
  if (!timingSafeEqual(tokenHash, dbToken.token_hash)) {
    return null;
  }

  const { token_hash, ...dbTokenWithoutHash } = dbToken;

  return {
    userId: dbToken.user_id,
    dbToken: dbTokenWithoutHash,
  };
}
