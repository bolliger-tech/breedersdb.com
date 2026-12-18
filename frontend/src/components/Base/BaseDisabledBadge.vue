<template>
  <q-badge color="warning" text-color="black">
    {{ t('entity.commonColumns.disabled') }}
  </q-badge>
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
const { t } = useI18n();
</script>
