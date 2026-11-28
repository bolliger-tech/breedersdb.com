<template>
  <!-- inputmode="tel": numeric keyboard with # -->
  <q-input
    ref="inputRef"
    v-model="modelValue"
    inputmode="tel"
    outlined
    dense
    type="text"
    :bg-color="inputBgColor"
    :error-message="errorMessage"
    :error="!!errorMessage"
    :hint="t('entity.labelIdOmitZeros')"
    :prefix="config.displayedPrefix"
    :rules="[
      (value: string | null) =>
        !!value ||
        t('base.validation.xIsRequired', {
          x: config.fieldName,
        }),
      (value: string | null) => {
        return (
          value === null ||
          utils.isValid(utils.zeroFill(value)) ||
          config.invalidMessage
        );
      },
    ]"
    clearable
    @keyup.enter="onInputEnd"
    @blur="onInputEnd"
    @focus="onFocus"
  />
</template>

<script setup lang="ts">
import { useInputBackground } from 'src/composables/useInputBackground';
import { useI18n } from 'src/composables/useI18n';
import { ref } from 'vue';
import {
  plantLabelIdUtils,
  plantGroupLabelIdUtils,
  lotLabelIdUtils,
  cultivarLabelIdUtils,
} from 'src/utils/labelIdUtils';
import { computed } from 'vue';
import { type QInput } from 'quasar';
import { focusInView } from 'src/utils/focusInView';

export interface EntityLabelIdInputProps {
  entityType: 'plant' | 'plantGroup' | 'cultivar' | 'lot';
  errorMessage?: string | undefined;
}

const props = defineProps<EntityLabelIdInputProps>();

const modelValue = defineModel<string | null>({ required: true });

const { t } = useI18n();

const config = computed(
  () =>
    ({
      plant: {
        utils: plantLabelIdUtils,
        displayedPrefix: undefined,
        fieldName: t('plants.fields.labelId'),
        invalidMessage: t('plants.errors.labelIdinvalid'),
      },
      plantGroup: {
        utils: plantGroupLabelIdUtils,
        displayedPrefix: plantGroupLabelIdUtils.prefix,
        fieldName: t('plantGroups.fields.labelId'),
        invalidMessage: t('plantGroups.errors.labelIdinvalid'),
      },
      cultivar: {
        utils: cultivarLabelIdUtils,
        displayedPrefix: cultivarLabelIdUtils.prefix,
        fieldName: t('cultivars.fields.labelId'),
        invalidMessage: t('cultivars.errors.labelIdinvalid'),
      },
      lot: {
        utils: lotLabelIdUtils,
        displayedPrefix: lotLabelIdUtils.prefix,
        fieldName: t('lots.fields.labelId'),
        invalidMessage: t('lots.errors.labelIdinvalid'),
      },
    })[props.entityType],
);
const utils = computed(() => config.value.utils);

const inputRef = ref<QInput | null>(null);

defineExpose({
  focus: () => inputRef.value && focusInView(inputRef.value),
});

function onInputEnd() {
  let value = modelValue.value;
  if (modelValue.value && utils.value.getSignificantDigits(modelValue.value)) {
    value = utils.value.zeroFill(value);
  }
  if (modelValue.value && props.entityType !== 'plant') {
    value = utils.value.removePrefix(value);
  }
  modelValue.value = value;
  inputRef.value?.blur();
}

function onFocus() {
  const significantDigits = utils.value.getSignificantDigits(modelValue.value);
  if (significantDigits) {
    modelValue.value = significantDigits;
  }
}

const { inputBgColor } = useInputBackground();
</script>
