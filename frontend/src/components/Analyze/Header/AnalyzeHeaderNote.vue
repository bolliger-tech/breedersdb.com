<template>
  <BaseInputLabel>
    <template #label>
      <div class="row">
        <div>{{ t('entity.commonColumns.note') }}</div>
        <q-btn
          v-if="modelValue && !editMode"
          color="primary"
          size="sm"
          class="q-ml-sm"
          flat
          :label="t('base.edit')"
          @click="editNote"
        />
      </div>
    </template>
    <template #default>
      <q-input
        v-if="modelValue || editMode"
        ref="inputRef"
        v-model="modelValue"
        :borderless="!editMode"
        :outlined="editMode"
        autogrow
        autocomplete="off"
        dense
        :clearable="editMode"
        type="textarea"
        :rules="[
          (val: string | null) =>
            !val ||
            val.length <= TEXTAREA_MAX_LENGTH ||
            t('base.validation.maxLen', { x: TEXTAREA_MAX_LENGTH }),
        ]"
        style="max-width: 500px"
        :style="!editMode ? 'margin-top: -0.9em' : ''"
        @focus="editMode = true"
        @blur="editMode = false"
      />
      <q-btn v-else color="primary" flat label="Add note" @click="editNote" />
    </template>
  </BaseInputLabel>
</template>

<script lang="ts" setup>
import { useI18n } from 'src/composables/useI18n';
import { ref, nextTick } from 'vue';
import BaseInputLabel from 'src/components/Base/BaseInputLabel.vue';
import { type QInput } from 'quasar';
import { TEXTAREA_MAX_LENGTH } from 'src/utils/constants';

const modelValue = defineModel<string | null>({ required: true });

const { t } = useI18n();
const editMode = ref(false);
const inputRef = ref<QInput | null>(null);

defineExpose({
  // the input is only rendered if there is a note or it is being edited
  validate: async () => (await inputRef.value?.validate()) ?? true,
  focus: editNote,
});

async function editNote() {
  editMode.value = true;
  await nextTick();
  inputRef.value?.focus();
}
</script>
