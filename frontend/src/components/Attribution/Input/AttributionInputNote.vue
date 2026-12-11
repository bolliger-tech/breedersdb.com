<template>
  <h5
    v-if="textInputShown || showPhotoInput"
    class="text-caption text-weight-bold q-mb-none q-mt-md"
  >
    {{ t('attributions.add.notes') }}
  </h5>

  <div class="column" :class="{ reverse: openInputsOrdered[0] === 'photo' }">
    <AttributionInputText
      v-if="textInputShown"
      ref="textInputRef"
      :model-value="textNote"
      :validation="{ maxLen: 2047, pattern: null }"
      :label="t('attributions.columns.textNote')"
      autofocus
      class="q-mt-sm"
      @update:model-value="updateTextNote"
      @clear="showTextInput = false"
      @blur="showTextInput = !!textNote"
    >
      <template v-if="textNoteHint" #hint>{{ textNoteHint }}</template>
    </AttributionInputText>

    <AttributionInputPhoto
      v-if="showPhotoInput"
      ref="photoInputRef"
      v-model="photoNote"
      class="q-mt-sm"
      @clear="showPhotoInput = false"
      @cancel="showPhotoInput = !!photoNote"
    />
  </div>

  <div class="row">
    <q-btn
      v-if="allowTextNote && !textInputShown"
      color="primary"
      flat
      size="sm"
      :label="t('attributions.add.addTextNote')"
      class="q-mt-sm"
      :disabled="disabled"
      @click="showTextInput = true"
    />
    <q-btn
      v-if="allowPhotoNote && !showPhotoInput"
      color="primary"
      flat
      size="sm"
      :label="t('attributions.add.addPhotoNote')"
      class="q-mt-sm"
      :disabled="disabled"
      @click="addPhotoNote"
    />
  </div>
</template>
<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import AttributionInputPhoto from 'src/components/Attribution/Input/AttributionInputPhoto.vue';
import AttributionInputText from 'src/components/Attribution/Input/AttributionInputText.vue';
import { computed, nextTick, ref, watch } from 'vue';
import { focusInView } from 'src/utils/focusInView';

export interface AttributionInputNoteProps {
  allowTextNote: boolean;
  allowPhotoNote: boolean;
  disabled?: boolean;
  textNoteHint?: string | undefined;
  // shown even when empty, e.g. as the prompt for a reason
  keepTextNoteOpen?: boolean;
}

const props = defineProps<AttributionInputNoteProps>();
const textNote = defineModel<string | null>('textNote', { required: true });
const photoNote = defineModel<File | string | null>('photoNote', {
  required: true,
});

const textInputRef = ref<InstanceType<typeof AttributionInputText> | null>(
  null,
);

defineExpose({
  clear,
  openTextNote,
  validate: () => textInputRef.value?.validate(),
  focus: () => textInputRef.value && focusInView(textInputRef.value),
});

const showTextInput = ref(textNote.value !== null);
const showPhotoInput = ref(photoNote.value !== null);
const textInputShown = computed(
  () => showTextInput.value || props.keepTextNoteOpen,
);

const photoInputRef = ref<InstanceType<typeof AttributionInputPhoto> | null>(
  null,
);

const { t } = useI18n();

function updateTextNote(val: string | null) {
  textNote.value = val || null;
}

async function openTextNote() {
  showTextInput.value = true;
  await nextTick();
  textInputRef.value?.focus();
}

async function addPhotoNote() {
  showPhotoInput.value = true;
  await nextTick();
  photoInputRef.value?.pickFiles();
}

const openInputsOrdered = ref<('text' | 'photo')[]>([]);
watch([textInputShown, showPhotoInput], ([text, photo]) => {
  if (text) {
    openInputsOrdered.value.push('text');
  } else {
    openInputsOrdered.value = openInputsOrdered.value.filter(
      (v) => v !== 'text',
    );
  }
  if (photo) {
    openInputsOrdered.value.push('photo');
  } else {
    openInputsOrdered.value = openInputsOrdered.value.filter(
      (v) => v !== 'photo',
    );
  }
});

function clear() {
  showTextInput.value = false;
  showPhotoInput.value = false;
  textNote.value = null;
  photoNote.value = null;
}
</script>
