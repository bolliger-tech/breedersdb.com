<template>
  <EntityButtonDelete
    ref="button"
    :label="t('personalAccessTokens.deleteAll.button')"
    :message="t('personalAccessTokens.deleteAll.confirmation', { email })"
    :error="error"
    :fetching="deleting"
    @delete="deleteAllPersonalAccessTokens"
    @reset-errors="resetErrors"
  />
</template>

<script setup lang="ts">
import { useMutation } from '@urql/vue';
import { useQuasar } from 'quasar';
import { useTemplateRef } from 'vue';
import EntityButtonDelete from 'src/components/Entity/EntityButtonDelete.vue';
import { graphql } from 'src/graphql';
import { useI18n } from 'src/composables/useI18n';

export interface PersonalAccessTokenButtonDeleteAllProps {
  userId: number;
  email: string;
}
const props = defineProps<PersonalAccessTokenButtonDeleteAllProps>();

const button = useTemplateRef('button');

function resetErrors() {
  error.value = undefined;
}

const {
  error,
  fetching: deleting,
  ...urql
} = useMutation(
  graphql(`
    mutation DeleteAllPersonalAccessTokens($userId: Int!) {
      delete_user_tokens(
        where: { user_id: { _eq: $userId }, type: { _eq: "pat" } }
      ) {
        affected_rows
      }
    }
  `),
);

const { notify } = useQuasar();

async function deleteAllPersonalAccessTokens() {
  const { data } = await urql.executeMutation(
    { userId: props.userId },
    { additionalTypenames: ['user_tokens'] },
  );
  if (!data?.delete_user_tokens) {
    return;
  }
  notify({
    type: 'positive',
    message: t(
      'personalAccessTokens.deleteAll.success',
      data.delete_user_tokens.affected_rows,
    ),
    timeout: 3000,
    position: 'top',
  });
  button.value?.close();
}

const { t } = useI18n();
</script>
