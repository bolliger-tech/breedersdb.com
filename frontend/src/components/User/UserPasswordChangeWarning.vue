<template>
  <BaseMessage type="warning" class="q-mt-xl q-mt-sm-lg" icon-size="md">
    {{
      isMe
        ? t('users.changePasswordWarning.logoutMe')
        : t('users.changePasswordWarning.logoutOthers')
    }}
  </BaseMessage>
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import BaseMessage from 'src/components/Base/BaseMessage.vue';

export interface UserPasswordChangeWarningProps {
  isMe: boolean;
}

defineProps<UserPasswordChangeWarningProps>();

const { t } = useI18n();
</script>
