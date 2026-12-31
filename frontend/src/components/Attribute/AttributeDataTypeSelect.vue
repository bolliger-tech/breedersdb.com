<template>
  <EntitySelect
    ref="attributeDataTypeRef"
    v-model="attributeDataType"
    :label="t('attributes.columns.dataType')"
    :options="attributeDataTypeOptions"
    option-value="value"
    option-label="label"
    :required="required"
    :clearable="false"
    :loading="fetching"
    :rules="[
      (val: (typeof attributeDataTypeOptions)[number] | null | undefined) =>
        dataTypeChangeRule(val?.value),
    ]"
  />
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import { ref, computed } from 'vue';
import EntitySelect from '../Entity/Edit/EntitySelect.vue';
import { focusInView } from 'src/utils/focusInView';
import type { AttributeDataTypes } from 'src/graphql';
import type { ComponentExposed } from 'vue-component-type-helpers';
import { useDataTypeChangeRule } from './useDataTypeChangeRule';

export interface AttributeDataTypeSelectProps {
  required?: boolean;
  initialDataType: AttributeDataTypes;
  attributeId?: number | undefined;
}

const props = defineProps<AttributeDataTypeSelectProps>();

const attributeDataTypeRef = ref<ComponentExposed<typeof EntitySelect> | null>(
  null,
);

defineExpose({
  validate: () => attributeDataTypeRef.value?.validate(),
  focus: () =>
    attributeDataTypeRef.value && focusInView(attributeDataTypeRef.value),
});

const modelValue = defineModel<AttributeDataTypes | null>({ required: true });

const { t } = useI18n();

const { dataTypeChangeRule, fetching } = useDataTypeChangeRule({
  attributeId: props.attributeId,
  initialDataType: props.initialDataType,
});

const attributeDataTypeOptions: { value: AttributeDataTypes; label: string }[] =
  [
    { value: 'TEXT', label: t('attributes.dataTypes.text') },
    { value: 'INTEGER', label: t('attributes.dataTypes.integer') },
    { value: 'FLOAT', label: t('attributes.dataTypes.float') },
    { value: 'BOOLEAN', label: t('attributes.dataTypes.boolean') },
    { value: 'DATE', label: t('attributes.dataTypes.date') },
    { value: 'PHOTO', label: t('attributes.dataTypes.photo') },
    { value: 'ATTACHMENT', label: t('attributes.dataTypes.attachment') },
    { value: 'RATING', label: t('attributes.dataTypes.rating') },
    { value: 'ENUM', label: t('attributes.dataTypes.enum') },
  ];

const attributeDataType = computed({
  get: () => attributeDataTypeOptions.find((o) => o.value === modelValue.value),
  set: (attributeDataType) =>
    (modelValue.value = attributeDataType?.value ?? null),
});
</script>
