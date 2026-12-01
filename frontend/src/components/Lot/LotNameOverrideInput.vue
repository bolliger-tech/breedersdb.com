<template>
  <EntityNameOverrideInput
    ref="inputRef"
    v-model="modelValue"
    :full-name="fullName"
    :maxlength="25"
    :rules="[
      (val: string | null | undefined) =>
        !val || val.length <= 25 || t('base.validation.maxLen', { x: 25 }),
      (val: string | null | undefined) =>
        !val ||
        /^[^\n\.]{1,25}$/.test(val) ||
        t('base.validation.noDotsOrNewLines'),
      nameTakenRule,
    ]"
    :loading="fetchingNameTaken"
    :hint="
      t('entity.nameOverrideHint.onNameOverride', {
        entity: t('base.entityName.lot', 1),
      })
    "
  />
</template>

<script setup lang="ts">
import EntityNameOverrideInput from '../Entity/Edit/EntityNameOverrideInput.vue';
import { useNameTakenRule } from 'src/composables/useNameTakenRule';
import { useI18n } from 'src/composables/useI18n';
import { ref } from 'vue';
import { focusInView } from 'src/utils/focusInView';
import type { InputRef } from 'src/composables/useEntityForm';

export interface LotNameInputProps {
  lotId: number | undefined;
  fullName: string | undefined;
}

const props = defineProps<LotNameInputProps>();
const modelValue = defineModel<string | null>({ required: true });

const inputRef = ref<InputRef | null>(null);
defineExpose({
  validate: () => inputRef.value?.validate(),
  focus: () => inputRef.value && focusInView(inputRef.value),
});

const { nameTakenRule, fetching: fetchingNameTaken } = useNameTakenRule({
  entityType: 'lot',
  existingId: props.lotId || undefined,
});

const { t } = useI18n();
</script>
