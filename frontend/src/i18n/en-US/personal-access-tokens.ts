export const personalAccessTokens = {
  title: 'Personal Access Token | Personal Access Tokens',
  searchPlaceholder: 'Search by name',

  fields: {
    expires: 'Expires',
    lastVerify: 'Last verify',
    token: 'Token',
  },

  expiresHint: 'Leave empty for indefinite validity.',

  visibility: {
    own: 'Only you can see your tokens.',
    others:
      'You can not see tokens of other users. They are only visible to their owner.',
  },

  tokenHidden:
    'The original token is only shown once upon creation. Delete this token and create a new one if you lost it.',

  deleteAll: {
    button: 'Delete all tokens',
    confirmation:
      "Delete all personal access tokens of {email}? All scripts and tools that use one of them lose access immediately. This can't be undone.",
    success:
      'There were no tokens to delete. | {count} token deleted. | {count} tokens deleted.',
  },

  created: {
    title: 'Personal Access Token Created',
    message:
      "Make sure to copy your new personal access token now. You won't be able to see it again!",
    tokenCopied: 'Personal access token copied to clipboard.',
    tokenCopyFailed: 'Failed to copy personal access token.',
    validUntilDate: 'Valid until deleted, at most until {date}',
    validUntilDeleted: 'Valid until deleted',
  },
};
