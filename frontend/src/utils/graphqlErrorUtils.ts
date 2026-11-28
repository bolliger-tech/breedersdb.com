import type { CombinedError } from '@urql/core';

// adapted from https://github.com/urql-graphql/urql/blob/65e15c568c9a0755894dfb02995f0262e1fe75f9/exchanges/graphcache/src/offlineExchange.ts#L59
export function isOfflineError(error: CombinedError) {
  return (
    !!error.networkError &&
    !error.response &&
    ((typeof navigator !== 'undefined' && navigator.onLine === false) ||
      /request failed|failed to fetch|network\s?error|load failed/i.test(
        error.networkError.message,
      ))
  );
}
