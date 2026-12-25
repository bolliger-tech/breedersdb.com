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
  <CultivarSelect
    :ref="(el) => (refs.cultivarId = el as InputRef | null)"
    v-model="data.cultivar_id"
    required
    :loading="fetchingMotherPlantsCount"
    :rules="[immutableCultivarRule]"
  />
  <EntityInput
    :ref="(el) => (refs.dateHarvested = el as InputRef | null)"
    v-model="data.date_harvested"
    :label="t('pollen.fields.dateHarvested')"
    type="date"
    :rules="[
      (v: string | null | undefined | Date) =>
        !v || defaultDateValidationRule(v),
    ]"
    autocomplete="off"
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
import type { PollenModalEditProps } from './PollenModalEdit.vue';
import type { InputRef } from 'src/composables/useEntityForm';
import { useEntityForm } from 'src/composables/useEntityForm';
import { useIsUnique } from 'src/composables/useIsUnique';
import CultivarSelect from '../Cultivar/CultivarSelect.vue';
import { useQuery } from '@urql/vue';
import { graphql } from 'src/graphql';
import { useValidationRule } from 'src/composables/useValidationRule';

export interface PollenEntityFormProps {
  pollen: PollenModalEditProps['pollen'];
}

const props = defineProps<PollenEntityFormProps>();
const emits = defineEmits<{
  change: [data: typeof data.value];
}>();
// for defineExpose() see below

const initialData = {
  name: props.pollen.name,
  cultivar_id: props.pollen.cultivar_id || null,
  date_harvested: props.pollen.date_harvested,
  note: props.pollen.note,
};

const data = ref({ ...initialData });

const refs = ref<{ [key: string]: InputRef | null }>({
  name: null,
  cultivarId: null,
  dateHarvested: null,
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

const { t } = useI18n();

const { isUnique: isNameUnique, fetching: fetchingNameUnique } = useIsUnique({
  tableName: 'pollen',
  existingId: ('id' in props.pollen && props.pollen.id) || undefined,
});

const motherPlantsCountQuery = useQuery({
  query: graphql(`
    query MotherPlantsWithPollenCount($pollen_id: Int!) {
      mother_plants_aggregate(where: { pollen_id: { _eq: $pollen_id } }) {
        aggregate {
          count
        }
      }
    }
  `),
  variables: { pollen_id: 'id' in props.pollen ? props.pollen.id : -1 },
  pause: !('id' in props.pollen),
  requestPolicy: 'cache-and-network',
  context: { additionalTypenames: ['mother_plants'] },
});

const { fetching: fetchingMotherPlantsCount } = motherPlantsCountQuery;

async function immutableCultivarRule(val: { id: number } | null | undefined) {
  if (!('id' in props.pollen) || val?.id === props.pollen.cultivar_id) {
    return true;
  }

  // resolves once the current count is loaded or failed to load
  const { data, error } = await motherPlantsCountQuery;
  if (error.value) return t('pollen.validation.motherPlantsLoadError');

  return (
    data.value?.mother_plants_aggregate.aggregate?.count === 0 ||
    t('pollen.validation.immutableCultivar')
  );
}

const { defaultDateValidationRule } = useValidationRule();
</script>
