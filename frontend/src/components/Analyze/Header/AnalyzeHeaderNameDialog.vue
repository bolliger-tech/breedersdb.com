<template>
  <q-dialog v-model="show">
    <q-card style="min-width: 300px">
      <q-card-section class="row items-center q-py-sm">
        <h2 class="q-ma-none nowrap-ellipsis" style="width: calc(100% - 34px)">
          {{ t('analyze.header.addName') }}
        </h2>
        <q-btn icon="close" flat round dense @click="show = false" />
      </q-card-section>

      <q-separator />

      <q-card-section>
        <EntityInput
          ref="inputRef"
          v-model="enteredName"
          :rules="[
            (v: string | null | undefined) =>
              !!v ||
              t('base.validation.xIsRequired', {
                x: t('entity.commonColumns.name'),
              }),
            (val: string) =>
              /^[^/\n]{1,45}$/.test(val) ||
              t('base.validation.noSlashesOrNewLinesMaxLength', { max: 45 }),
            async (val: string) =>
              (await isUnique(val)) || t('base.validation.nameNotUnique'),
          ]"
          required
          :loading="isUniqueFetching"
          :label="t('entity.commonColumns.name')"
          trim
          debounce="300"
          @keydown.enter="onEnter"
        />
      </q-card-section>

      <q-separator />
      <q-card-actions align="right">
        <q-btn
          flat
          :label="t('base.cancel')"
          color="primary"
          @click="show = false"
        />
        <q-btn
          flat
          :label="t('base.save')"
          color="primary"
          @click="validateNameAndSave"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import EntityInput from 'src/components/Entity/Edit/EntityInput.vue';
import { ref, computed, nextTick, watch } from 'vue';
import type { AnalysisBaseTables } from 'src/graphql';
import { useIsUnique } from 'src/composables/useIsUnique';

export interface AnalyzeHeaderNameDialogProps {
  name: string;
  analysisId: 'new' | number;
  baseTable: AnalysisBaseTables;
}

const props = defineProps<AnalyzeHeaderNameDialogProps>();
const show = defineModel<boolean>('show', { required: true });
const emit = defineEmits<{ save: [name: string] }>();

const inputRef = ref<InstanceType<typeof EntityInput> | null>(null);
const enteredName = ref(props.name);

const additionalWhere = computed(() => ({
  base_table: { _eq: props.baseTable },
}));

const { isUnique, fetching: isUniqueFetching } = useIsUnique({
  tableName: 'analyses',
  existingId:
    typeof props.analysisId === 'number' ? props.analysisId : undefined,
  additionalWhere,
});

// Only the latest save may finish. Opening or closing the dialog discards it.
let latestSaveId = 0;

watch(show, (isOpen) => {
  latestSaveId++;
  if (isOpen) {
    enteredName.value = props.name;
  }
});

async function validateNameAndSave() {
  const saveId = ++latestSaveId;
  let checkedName: string;
  let isValid: boolean | undefined;

  // the user can change the name during the check
  do {
    await nextTick(); // the input validates the value of its last render
    checkedName = enteredName.value;
    isValid = await inputRef.value?.validate();
    if (saveId !== latestSaveId) return;
  } while (enteredName.value !== checkedName);

  if (isValid) {
    show.value = false;
    emit('save', checkedName);
  }
}

async function onEnter(event: KeyboardEvent) {
  // the debounce and the trim on blur may still be pending
  enteredName.value = (event.target as HTMLInputElement).value.trim();
  await validateNameAndSave();
}

const { t } = useI18n();
</script>
