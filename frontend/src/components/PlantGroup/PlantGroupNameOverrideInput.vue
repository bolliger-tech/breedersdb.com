<template>
  <EntityNameOverrideInput
    ref="inputRef"
    v-model="modelValue"
    :full-name="fullName"
    :maxlength="77"
    :rules="[
      (val: string | null | undefined) =>
        !val || val.length <= 77 || t('base.validation.maxLen', { x: 77 }),
      (val: string | null | undefined) =>
        !val ||
        /^[^\n\.]{1,77}$/.test(val) ||
        t('base.validation.noDotsOrNewLines'),
      async (val: string | null | undefined) => {
        const holder = val ? await findNameHolder(val) : null;
        return !holder || t(`base.validation.nameUsedBy.${holder}`);
      },
    ]"
    :loading="fetchingNameHolder"
    :hint="
      t('entity.nameOverrideHint.onNameOverride', {
        entity: t('base.entityName.plantGroup', 1),
      })
    "
  />
</template>

<script setup lang="ts">
import EntityNameOverrideInput from 'src/components/Entity/Edit/EntityNameOverrideInput.vue';
import { useNameHolder } from 'src/composables/useNameHolder';
import { useI18n } from 'src/composables/useI18n';
import { ref } from 'vue';
import { focusInView } from 'src/utils/focusInView';
import type { InputRef } from 'src/composables/useEntityForm';

export interface PlantGroupNameInputProps {
  plantGroupId: number | undefined;
  fullName: string | undefined;
}

const props = defineProps<PlantGroupNameInputProps>();
const modelValue = defineModel<string | null>({ required: true });

const inputRef = ref<InputRef | null>(null);
defineExpose({
  validate: () => inputRef.value?.validate(),
  focus: () => inputRef.value && focusInView(inputRef.value),
});

const { findNameHolder, fetching: fetchingNameHolder } = useNameHolder({
  entityType: 'plantGroup',
  existingId: props.plantGroupId || undefined,
});

const { t } = useI18n();
</script>
