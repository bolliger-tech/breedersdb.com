<template>
  <EntityInput
    :ref="(el) => (refs.name = el as InputRef | null)"
    v-model="data.name"
    :label="t('entity.commonColumns.name')"
    :rules="[
      (val: string) =>
        !!val ||
        t('base.validation.xIsRequired', { x: t('entity.commonColumns.name') }),
      (val: string) =>
        /^[^\n]{1,45}$/.test(val) ||
        t('base.validation.noNewLinesMaxLength', { max: 45 }),
      async (val: string) =>
        (await isNameUnique(val)) || t('base.validation.nameNotUnique'),
    ]"
    type="text"
    autocomplete="off"
    debounce="300"
    :loading="fetchingNameUnique"
    required
    trim
  />
  <OrchardSelect
    :ref="(el) => (refs.orchardId = el as InputRef | null)"
    v-model="data.orchard_id"
    :include-id="props.plantRow.orchard_id"
    required
  />
  <EntityInput
    :ref="(el) => (refs.dateCreated = el as InputRef | null)"
    v-model="data.date_created"
    :label="t('plantRows.fields.dateCreated')"
    type="date"
    :rules="[
      (v: string | null | undefined | Date) =>
        !v || defaultDateValidationRule(v),
    ]"
    autocomplete="off"
  />
  <EntityInput
    :ref="(el) => (refs.dateEliminated = el as InputRef | null)"
    v-model="data.date_eliminated"
    :label="t('plantRows.fields.dateEliminated')"
    type="date"
    :rules="[
      (v: string | null | undefined | Date) =>
        !v || defaultDateValidationRule(v),
    ]"
    autocomplete="off"
    :hint="
      data.date_eliminated
        ? t('plantRows.hints.dateEliminatedFalse')
        : t('plantRows.hints.dateEliminatedTrue')
    "
  />
  <EntityInput
    :ref="(el) => (refs.note = el as InputRef | null)"
    v-model.trim="data.note"
    :label="t('entity.commonColumns.note')"
    type="textarea"
    :rules="[
      (val: string | null | undefined) =>
        !val || val.length <= 2047 || t('base.validation.maxLen', { x: 2047 }),
    ]"
    autocomplete="off"
    autogrow
  />
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import { ref } from 'vue';
import EntityInput from '../Entity/Edit/EntityInput.vue';
import { watch } from 'vue';
import { makeModalPersistentSymbol } from '../Entity/modalProvideSymbols';
import { useInjectOrThrow } from 'src/composables/useInjectOrThrow';
import type { PlantRowModalEditProps } from './PlantRowModalEdit.vue';
import type { InputRef } from 'src/composables/useEntityForm';
import { useEntityForm } from 'src/composables/useEntityForm';
import OrchardSelect from '../Orchard/OrchardSelect.vue';
import { useIsUnique } from 'src/composables/useIsUnique';
import { useValidationRule } from 'src/composables/useValidationRule';

export interface PlantRowEntityFormProps {
  plantRow: PlantRowModalEditProps['plantRow'];
}

const props = defineProps<PlantRowEntityFormProps>();
const emits = defineEmits<{
  change: [data: typeof data.value];
}>();
// for defineExpose() see below

const initialData = {
  name: props.plantRow.name,
  orchard_id: props.plantRow.orchard_id || null,
  date_created: props.plantRow.date_created,
  date_eliminated: props.plantRow.date_eliminated,
  note: props.plantRow.note,
};

const data = ref({ ...initialData });

const refs = ref<{ [key: string]: InputRef | null }>({
  name: null,
  orchardId: null,
  dateEliminated: null,
  dateCreated: null,
  note: null,
});

const { isDirty, validate } = useEntityForm({
  refs,
  data,
  initialData,
});

defineExpose({ validate });

const makeModalPersistent = useInjectOrThrow(makeModalPersistentSymbol);
watch(isDirty, () => makeModalPersistent(isDirty.value));

watch(data, (newData) => emits('change', newData), { deep: true });

const { isUnique: isNameUnique, fetching: fetchingNameUnique } = useIsUnique({
  tableName: 'plant_rows',
  existingId: ('id' in props.plantRow && props.plantRow.id) || undefined,
});

const { t } = useI18n();
const { defaultDateValidationRule } = useValidationRule();
</script>
