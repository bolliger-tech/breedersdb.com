import { defineBoot } from '#q-app';
import urql, {
  cacheExchange,
  Client,
  fetchExchange,
  mapExchange,
  type CombinedError,
  type MapExchangeOpts,
} from '@urql/vue';
import { retryExchange, type RetryExchangeOptions } from '@urql/exchange-retry';
import { requestPolicyExchange } from '@urql/exchange-request-policy';
import { LoadingBar } from 'quasar';

// must match with cloud-function/src/lib/cookies.ts
const FE_COOKIE_NAME = 'breedersdb.user';

function startLoadingBar() {
  LoadingBar.start();
}

function stopLoadingBar() {
  // for some very strange reason we must sometimes call stop multiple times
  // to actually stop the loading bar. so this is a very dirty hack to solve
  // that.
  const timeout = Date.now() + 100; // 100ms
  while (LoadingBar.isActive && Date.now() < timeout) {
    LoadingBar.stop();
  }
}

export function createUrqlClient() {
  // hasura could not check the credentials. they may still be valid.
  const isAuthWebhookFailure = (error: CombinedError) =>
    [
      // hasura can't reach the webhook
      'webhook authentication request failed',
      // the webhook answers with an error other than 401
      'Invalid response from authorization hook',
    ].includes(error.graphQLErrors[0]?.message ?? '');

  const retryOptions: RetryExchangeOptions = {
    initialDelayMs: 50,
    randomDelay: false,
    maxNumberAttempts: 10,
    // HACK: retrying on a failure of the auth webhook is a hack to cope with
    // cold starts. The first request after a cold start often fails because
    // the webhook is not reachable or can't look up the user yet.
    retryIf: (error) => !!error.networkError || isAuthWebhookFailure(error),
  };

  const loadingBarTriggers: MapExchangeOpts = {
    onOperation: (operation) => {
      if (['query', 'mutation'].includes(operation.kind)) {
        startLoadingBar();
      }
    },
    onResult: () => {
      stopLoadingBar();
    },
    onError: () => {
      stopLoadingBar();
    },
  };

  const invalidAuthCookieHandler: MapExchangeOpts = {
    onResult: (result) => {
      if (
        result.error?.graphQLErrors[0]?.extensions?.code === 'access-denied'
      ) {
        // our token is invalid, remove fe cookie and reload to trigger router
        document.cookie = `${FE_COOKIE_NAME}=; SameSite=Lax; Max-Age=0; Path=/`;
        window.location.reload();
      }
    },
  };

  return new Client({
    url: '/api/hasura/v1/graphql',
    preferGetMethod: false,
    exchanges: [
      requestPolicyExchange({
        ttl: 15 * 60 * 1000, // 15 minutes -- in the field, internet may be slow
      }),
      cacheExchange,
      retryExchange(retryOptions),
      mapExchange(loadingBarTriggers),
      mapExchange(invalidAuthCookieHandler),
      fetchExchange,
    ],
  });
}

export default defineBoot(({ app }) => {
  app.use(urql, createUrqlClient());
});
