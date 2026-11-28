<template>
  <article
    class="q-my-md q-pa-sm bg-black text-negative rounded-borders"
    style="max-width: 100%"
  >
    <template v-if="isOfflineError">
      <BaseMessage type="error" icon-size="xl">
        <h3 class="q-my-none col text-white">
          {{ t('base.networkError.title') }}
        </h3>
      </BaseMessage>
      <p class="text-white q-mt-md q-mb-sm body-text1">
        {{ t('base.networkError.message') }}
      </p>
    </template>

    <template v-else>
      <h3 class="q-mt-sm">GraphQL Error</h3>
      <p class="base-graphql-error__msg">
        {{
          error.message.startsWith('[GraphQL]')
            ? error.message.slice(10)
            : error.message
        }}
      </p>
      <pre class="q-ma-none base-graphql-error__msg">{{
        JSON.stringify(error, null, 2)
      }}</pre>
    </template>
  </article>
</template>

<script lang="ts" setup>
import type { CombinedError } from '@urql/core';
import { computed, onMounted } from 'vue';
import { captureException } from '@sentry/browser';
import { useI18n } from 'src/composables/useI18n';
import BaseMessage from 'src/components/Base/BaseMessage.vue';
import { isOfflineError as isOffline } from 'src/utils/graphqlErrorUtils';

export interface BaseGraphqlErrorProps {
  error: CombinedError;
  throw?: boolean | undefined;
}

const props = withDefaults(defineProps<BaseGraphqlErrorProps>(), {
  throw: false,
});

const isOfflineError = computed(() => isOffline(props.error));

onMounted(() => {
  if (props.error && props.throw) {
    throw props.error; // reports automatically to Sentry
  } else if (props.error) {
    captureException(props.error);
    console.error(props.error);
  }
});

const { t } = useI18n();
</script>

<style lang="scss" scoped>
.base-graphql-error__msg {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
