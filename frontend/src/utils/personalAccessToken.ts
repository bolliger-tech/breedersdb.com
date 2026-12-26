// ⚠️ The token format must match /cloud-function/src/lib/personalAccessToken.ts ⚠️

const TOKEN_ID_DIGITS = 12;

export function combineToPersonalAccessToken({
  tokenId,
  token,
}: {
  tokenId: number;
  token: string;
}): string {
  const tokenIdStr = tokenId.toString().padStart(TOKEN_ID_DIGITS, '0');
  return `${tokenIdStr}${token}`;
}
