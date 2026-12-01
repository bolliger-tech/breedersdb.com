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
      async (val: string | null | undefined) => {
        const holder = val ? await findNameHolder(val) : null;
        return !holder || t(`base.validation.nameUsedBy.${holder}`);
      },
    ]"
    :loading="fetchingNameHolder"
    :hint="
      t('entity.nameOverrideHint.onNameOverride', {
        entity: t('base.entityName.lot', 1),
      })
    "
  />
</template>

<script setup lang="ts">
import EntityNameOverrideInput from '../Entity/Edit/EntityNameOverrideInput.vue';
import { useNameHolder } from 'src/composables/useNameHolder';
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

const { findNameHolder, fetching: fetchingNameHolder } = useNameHolder({
  entityType: 'lot',
  existingId: props.lotId || undefined,
});

const { t } = useI18n();
</script>
