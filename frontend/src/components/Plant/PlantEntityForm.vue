<template>
  <PlantLabelIdEdit
    :ref="(el) => (refs.labelId = el as InputRef | null)"
    v-model="data.label_id"
    :eliminated="!!data.date_eliminated"
    :stored-label-id="initialLabelId"
  />
  <PlantGroupSelect
    :ref="(el) => (refs.plantGroupId = el as InputRef | null)"
    v-model="data.plant_group_id"
    required
    :include-id="props.plant.plant_group?.id"
    autocreate
    :loading="fetchingMotherPlantsCount"
    :rules="[immutableCultivarRule]"
  />
  <PlantRowSelect
    :ref="(el) => (refs.plantRowId = el as InputRef | null)"
    v-model="data.plant_row_id"
    :include-id="props.plant.plant_row?.id"
  />
  <EntityInput
    :ref="(el) => (refs.distancePlantRowStart = el as InputRef | null)"
    v-model="data.distance_plant_row_start"
    :label="t('plants.fields.distancePlantRowStart')"
    :rules="[
      (val: string) =>
        !val ||
        parseFloat(val) >= 0 ||
        t('plants.errors.distancePlantRowStart'),
    ]"
    type="number"
    autocomplete="off"
    :step="0.01"
    :hint="t('plants.hints.distancePlantRowStart')"
  />
  <EntityInput
    :ref="(el) => (refs.dateGrafted = el as InputRef | null)"
    v-model="data.date_grafted"
    :label="t('plants.fields.dateGrafted')"
    type="date"
    :rules="[
      (v: string | null | undefined | Date) =>
        !v || defaultDateValidationRule(v),
    ]"
    autocomplete="off"
  />
  <RootstockSelect
    :ref="(el) => (refs.rootstockId = el as InputRef | null)"
    v-model="data.rootstock_id"
  />
  <GraftingSelect
    :ref="(el) => (refs.graftingId = el as InputRef | null)"
    v-model="data.grafting_id"
  />
  <EntityInput
    :ref="(el) => (refs.datePlanted = el as InputRef | null)"
    v-model="data.date_planted"
    :label="t('plants.fields.datePlanted')"
    type="date"
    :rules="[
      (v: string | null | undefined | Date) =>
        !v || defaultDateValidationRule(v),
    ]"
    autocomplete="off"
  />
  <EntityInput
    :ref="(el) => (refs.dateLabeled = el as InputRef | null)"
    v-model="data.date_labeled"
    :label="t('plants.fields.dateLabeled')"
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
    :label="t('plants.fields.dateEliminated')"
    type="date"
    :rules="[
      (v: string | null | undefined | Date) =>
        !v || defaultDateValidationRule(v),
    ]"
    autocomplete="off"
    :hint="
      data.date_eliminated
        ? t('plants.hints.dateEliminatedFalse')
        : t('plants.hints.dateEliminatedTrue')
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
import PlantGroupSelect from 'src/components/PlantGroup/PlantGroupSelect.vue';
import PlantRowSelect from 'src/components/PlantRow/PlantRowSelect.vue';
import PlantLabelIdEdit from './PlantLabelIdEdit.vue';
import EntityInput from '../Entity/Edit/EntityInput.vue';
import RootstockSelect from 'src/components/Rootstock/RootstockSelect.vue';
import GraftingSelect from 'src/components/Grafting/GraftingSelect.vue';
import { watch } from 'vue';
import { makeModalPersistentSymbol } from '../Entity/modalProvideSymbols';
import { useInjectOrThrow } from 'src/composables/useInjectOrThrow';
import type { PlantModalEditProps } from './PlantModalEdit.vue';
import { plantLabelIdUtils } from 'src/utils/labelIdUtils';
import type { InputRef } from 'src/composables/useEntityForm';
import { useEntityForm } from 'src/composables/useEntityForm';
import { useValidationRule } from 'src/composables/useValidationRule';
import { useQuery } from '@urql/vue';
import { graphql } from 'src/graphql';

export interface PlantEntityFormProps {
  plant: PlantModalEditProps['plant'];
}

const props = defineProps<PlantEntityFormProps>();
const emits = defineEmits<{
  change: [data: typeof data.value];
}>();
// for defineExpose() see below

// new plant has no label_id
const initialLabelId = 'label_id' in props.plant ? props.plant.label_id : '';

const initialData = {
  label_id: initialLabelId,
  plant_group_id: props.plant.plant_group?.id || null,
  plant_row_id: props.plant.plant_row?.id || null,
  distance_plant_row_start: props.plant.distance_plant_row_start,
  date_grafted: props.plant.date_grafted,
  date_planted: props.plant.date_planted,
  date_eliminated: props.plant.date_eliminated,
  date_labeled: props.plant.date_labeled,
  rootstock_id: props.plant.rootstock?.id || null,
  grafting_id: props.plant.grafting?.id || null,
  note: props.plant.note,
};

const data = ref({ ...initialData });

watch(
  () => data.value.date_eliminated,
  (eliminated) => {
    data.value.label_id = eliminated
      ? plantLabelIdUtils.addPrefix(data.value.label_id)
      : plantLabelIdUtils.removePrefix(data.value.label_id);
  },
);

const refs = ref<{ [key: string]: InputRef | null }>({
  labelId: null,
  plantGroupId: null,
  plantRowId: null,
  distancePlantRowStart: null,
  dateGrafted: null,
  rootstockId: null,
  graftingId: null,
  datePlanted: null,
  dateLabeled: null,
  dateEliminated: null,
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
const { defaultDateValidationRule } = useValidationRule();

const motherPlantsCountQuery = useQuery({
  query: graphql(`
    query MotherPlantsWithPlantCount($plant_id: Int!) {
      mother_plants_aggregate(where: { plant_id: { _eq: $plant_id } }) {
        aggregate {
          count
        }
      }
    }
  `),
  variables: { plant_id: 'id' in props.plant ? props.plant.id : -1 },
  pause: !('id' in props.plant),
  requestPolicy: 'cache-and-network',
  context: { additionalTypenames: ['mother_plants'] },
});

const { fetching: fetchingMotherPlantsCount } = motherPlantsCountQuery;

async function immutableCultivarRule(
  val: { cultivar_id: number } | null | undefined,
) {
  if (
    !('id' in props.plant) ||
    val?.cultivar_id === props.plant.plant_group?.cultivar.id
  ) {
    return true;
  }

  // resolves once the current count is loaded or failed to load
  const { data, error } = await motherPlantsCountQuery;
  if (error.value) return t('plants.validation.motherPlantsLoadError');

  return (
    data.value?.mother_plants_aggregate.aggregate?.count === 0 ||
    t('plants.validation.immutableCultivar')
  );
}
</script>
