<template>
  <BaseInputLabel :label="t('users.fields.password')">
    <q-btn
      color="primary"
      unelevated
      :label="t('users.changePassword')"
      @click="openDialog"
    />
  </BaseInputLabel>

  <q-dialog v-model="open">
    <EntityModalContent
      v-if="open"
      :title="t('users.changePassword')"
      :loading="fetching"
      :save-error="error"
      :validation-error="validationError"
      @cancel="open = false"
      @save="changePassword"
      @reset-errors="() => (validationError = null)"
    >
      <EntityInputPassword
        :ref="(el) => (refs.password = el as InputRef | null)"
        v-model="data.password"
        :label="t('users.fields.newPassword')"
        :autocomplete="me?.id === userId ? 'new-password' : 'off'"
        required
        :rules="[
          (val: string | null | undefined) =>
            (!!val && isValidPassword(val)) ||
            t('users.validation.invalidPassword'),
        ]"
      />
      <BaseMessage type="warning" class="q-mt-xl q-mt-sm-lg" icon-size="md">
        {{
          me?.id === userId
            ? t('users.changePasswordWarning.logoutMe')
            : t('users.changePasswordWarning.logoutOthers')
        }}
      </BaseMessage>
      <q-checkbox
        v-model="data.deleteTokens"
        class="q-mt-md"
        :label="t('users.changePasswordDeleteTokens.label')"
      />
      <div class="text-caption">
        {{ t('users.changePasswordDeleteTokens.hint') }}
      </div>
      <template #action-left><div /></template>
    </EntityModalContent>
  </q-dialog>
</template>

<script setup lang="ts">
import { useMutation } from '@urql/vue';
import { graphql } from 'src/graphql';
import { useI18n } from 'src/composables/useI18n';
import { useMe } from 'src/composables/useMe';
import { ref, watch } from 'vue';
import type { InputRef } from 'src/composables/useEntityForm';
import { useEntityForm } from 'src/composables/useEntityForm';
import { useInjectOrThrow } from 'src/composables/useInjectOrThrow';
import { makeModalPersistentSymbol } from 'src/components/Entity/modalProvideSymbols';
import EntityInputPassword from 'src/components/Entity/Edit/EntityInputPassword.vue';
import EntityModalContent from 'src/components/Entity/EntityModalContent.vue';
import { isValidPassword } from 'src/utils/validationUtils';
import { useRouter } from 'vue-router';
import BaseInputLabel from 'src/components/Base/BaseInputLabel.vue';
import BaseMessage from 'src/components/Base/BaseMessage.vue';

export interface UserButtonChangePasswordProps {
  userId: number;
}
const props = defineProps<UserButtonChangePasswordProps>();

const open = ref(false);

const initialData = {
  password: null,
  deleteTokens: false,
};

const data = ref({ ...initialData });

function openDialog() {
  data.value = { ...initialData };
  open.value = true;
}

const refs = ref<{ [key: string]: InputRef | null }>({
  passwordRef: null,
});

const { isDirty, validate } = useEntityForm({
  refs,
  data,
  initialData,
});

defineExpose({ validate });

const validationError = ref<string | null>(null);
const makeModalPersistent = useInjectOrThrow(makeModalPersistentSymbol);
watch(isDirty, () => makeModalPersistent(isDirty.value));

const { error, fetching, ...urql } = useMutation(
  // the password must come first: if it is rejected, the tokens must stay
  graphql(`
    mutation ChangePassword(
      $password: String!
      $user_id: Int!
      $delete_tokens: Boolean!
    ) {
      ChangePassword(password: $password, user_id: $user_id) {
        id
      }
      delete_user_tokens(
        where: { user_id: { _eq: $user_id }, type: { _eq: "pat" } }
      ) @include(if: $delete_tokens) {
        affected_rows
      }
    }
  `),
);

const me = useMe();
const router = useRouter();

async function changePassword() {
  const isValid = await validate();
  validationError.value = isValid ? null : t('base.validation.invalidFields');
  if (!isValid || !data.value.password) {
    return;
  }

  return urql
    .executeMutation(
      {
        user_id: props.userId,
        password: data.value.password,
        delete_tokens: data.value.deleteTokens,
      },
      { additionalTypenames: ['user_tokens'] },
    )
    .then(async (result) => {
      if (result.error) {
        return;
      }
      if (props.userId === me.value?.id) {
        // trigger signin
        await router.push({ path: '/users' });
        return;
      }
      open.value = false;
    });
}

const { t } = useI18n();
</script>
