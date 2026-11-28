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
    :hint="hint"
    :prefix="prefix"
    :rules="[
      (value: string | null) =>
        !!value ||
        t('base.validation.xIsRequired', {
          x: t('entity.picker.labelId'),
        }),
    ]"
    clearable
    @keyup.enter="inputRef?.blur()"
  />
</template>

<script setup lang="ts">
import { useInputBackground } from 'src/composables/useInputBackground';
import { useI18n } from 'src/composables/useI18n';
import { ref } from 'vue';
import { type QInput } from 'quasar';
import { focusInView } from 'src/utils/focusInView';

export interface EntityLabelIdInputProps {
  hint: string;
  prefix?: string | undefined;
  errorMessage?: string | undefined;
}

defineProps<EntityLabelIdInputProps>();

const modelValue = defineModel<string | null>({ required: true });

const { t } = useI18n();

const inputRef = ref<QInput | null>(null);

defineExpose({
  focus: () => inputRef.value && focusInView(inputRef.value),
});

const { inputBgColor } = useInputBackground();
</script>
