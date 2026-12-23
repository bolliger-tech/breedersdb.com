<template>
  <CultivarSelect
    :ref="(el) => (refs.motherCultivarId = el as InputRef | null)"
    v-model="data.mother_cultivar_id"
    :label="t('crossings.fields.motherCultivar')"
    :loading="fetchingMotherPlants || fetchingMotherAncestryCycle"
    :rules="[motherAncestryCycleRule]"
    :disable="hasMotherPlants"
    :readonly="hasMotherPlants"
    :hint="hasMotherPlants ? t('crossings.hints.readonlyCultivar') : undefined"
  />
  <CultivarSelect
    :ref="(el) => (refs.fatherCultivarId = el as InputRef | null)"
    v-model="data.father_cultivar_id"
    :label="t('crossings.fields.fatherCultivar')"
    :loading="fetchingMotherPlants || fetchingFatherAncestryCycle"
    :rules="[fatherMatchesPollenRule, fatherAncestryCycleRule]"
    :disable="isFatherLocked || isFatherLockPending"
    :readonly="isFatherLocked || isFatherLockPending"
    :hint="isFatherLocked ? t('crossings.hints.readonlyCultivar') : undefined"
  />
  <EntityInput
    :ref="(el) => (refs.name = el as InputRef | null)"
    v-model="data.name"
    :label="t('entity.commonColumns.name')"
    :rules="[
      (val: string) =>
        !!val ||
        t('base.validation.xIsRequired', { x: t('entity.commonColumns.name') }),
      (val: string) =>
        /^[-_\p{Letter}\d]{1,8}$/u.test(val) ||
        t('base.validation.noSpecialCharsMaxLength', { max: 8 }),
      nameTakenRule,
    ]"
    type="text"
    autocomplete="off"
    debounce="300"
    :loading="fetchingNameTaken"
    :error="acronymsError ? true : undefined"
    :error-message="
      acronymsError ? t('crossings.acronymsLoadError') : undefined
    "
    required
    trim
    :explainer="t('crossings.nameExplainer')"
  >
    <template v-if="suggestedName && suggestedName !== data.name" #append>
      <q-btn
        :label="t('crossings.autoFillName')"
        flat
        dense
        @click="applySuggestedName"
      />
    </template>
  </EntityInput>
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
import { computed, ref } from 'vue';
import EntityInput from '../Entity/Edit/EntityInput.vue';
import { watch } from 'vue';
import { makeModalPersistentSymbol } from '../Entity/modalProvideSymbols';
import { useInjectOrThrow } from 'src/composables/useInjectOrThrow';
import type { CrossingModalEditProps } from './CrossingModalEdit.vue';
import type { InputRef } from 'src/composables/useEntityForm';
import { useEntityForm } from 'src/composables/useEntityForm';
import { useNameTakenRule } from 'src/composables/useNameTakenRule';
import { useAncestryCycleRule } from 'src/composables/useAncestryCycleRule';
import CultivarSelect from '../Cultivar/CultivarSelect.vue';
import { graphql } from 'src/graphql';
import { useQuery } from '@urql/vue';

export interface CrossingEntityFormProps {
  crossing: CrossingModalEditProps['crossing'];
}

const props = defineProps<CrossingEntityFormProps>();
const emits = defineEmits<{
  change: [data: typeof data.value];
}>();
// for defineExpose() see below

const initialData = {
  name: props.crossing.name,
  mother_cultivar_id: props.crossing.mother_cultivar_id || null,
  father_cultivar_id: props.crossing.father_cultivar_id || null,
  note: props.crossing.note,
};

const data = ref({ ...initialData });

const refs = ref<{ [key: string]: InputRef | null }>({
  name: null,
  motherCultivarId: null,
  fatherCultivarId: null,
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

const { nameTakenRule, fetching: fetchingNameTaken } = useNameTakenRule({
  entityType: 'crossing',
  existingId: ('id' in props.crossing && props.crossing.id) || undefined,
});

// one per field, so each select only spins for its own check
const crossingId = ('id' in props.crossing && props.crossing.id) || undefined;
const {
  ancestryCycleRule: motherAncestryCycleRule,
  fetching: fetchingMotherAncestryCycle,
} = useAncestryCycleRule({ link: 'crossingParent', entityId: crossingId });
const {
  ancestryCycleRule: fatherAncestryCycleRule,
  fetching: fetchingFatherAncestryCycle,
} = useAncestryCycleRule({ link: 'crossingParent', entityId: crossingId });

const motherPlantsQuery = graphql(`
  query MotherPlants($crossingId: Int!) {
    mother_plants(where: { crossing_id: { _eq: $crossingId } }) {
      id
      plant_id
      pollen {
        id
        cultivar {
          id
          display_name
        }
      }
    }
  }
`);

const { data: motherPlantsData, fetching: fetchingMotherPlants } = useQuery({
  query: motherPlantsQuery,
  variables: { crossingId: 'id' in props.crossing ? props.crossing.id : -1 },
  pause: !('id' in props.crossing),
  requestPolicy: 'cache-and-network',
  context: { additionalTypenames: ['mother_plants'] },
});

const hasMotherPlants = computed(
  () => !!motherPlantsData.value?.mother_plants?.length,
);

// the distinct cultivars of the mother plants' pollen, by id
const pollenCultivarNames = computed(
  () =>
    new Map(
      motherPlantsData.value?.mother_plants.flatMap(({ pollen }) =>
        pollen ? [[pollen.cultivar.id, pollen.cultivar.display_name]] : [],
      ),
    ),
);

// The pollen can be recorded before the father. So lock only a saved father,
// an empty one can still be set.
const isFatherLocked = computed(
  () => !!initialData.father_cultivar_id && pollenCultivarNames.value.size > 0,
);

// Until the mother plants are loaded, a saved father could be changed and then
// get locked with the changed value.
const isFatherLockPending = computed(
  () =>
    !!initialData.father_cultivar_id &&
    fetchingMotherPlants.value &&
    !motherPlantsData.value,
);

// The database enforces this too, but its message doesn't reach the user in
// production, so check it upfront.
function fatherMatchesPollenRule(
  father: { id: number; display_name: string } | null | undefined,
) {
  // a locked father can't be corrected here, so don't block saving other fields
  if (!father || isFatherLocked.value) return true;

  const names = pollenCultivarNames.value;
  if (names.size > 1) {
    return t('crossings.validation.severalPollenCultivars', {
      pollenCultivars: [...names.values()].join(', '),
    });
  }

  return (
    names.size === 0 ||
    names.has(father.id) ||
    t('crossings.validation.fatherPollenCultivarMismatch', {
      fatherCultivar: father.display_name,
      pollenCultivar: [...names.values()].join(),
    })
  );
}

const cultivarAcronymsQuery = graphql(`
  query CrossingCultivarAcronyms($ids: [Int!]!) {
    cultivars(where: { id: { _in: $ids } }) {
      id
      acronym
    }
  }
`);

const acronymIds = computed(() =>
  [data.value.mother_cultivar_id, data.value.father_cultivar_id].filter(
    (id): id is number => !!id,
  ),
);

const { data: acronymsData, error: acronymsError } = useQuery({
  query: cultivarAcronymsQuery,
  variables: computed(() => ({ ids: acronymIds.value })),
  pause: computed(() => acronymIds.value.length === 0),
  requestPolicy: 'cache-and-network',
  context: { additionalTypenames: ['cultivars'] },
});

const suggestedName = computed(() => {
  const byId = new Map(
    acronymsData.value?.cultivars?.map((c) => [c.id, c.acronym]) ?? [],
  );
  const mother = byId.get(data.value.mother_cultivar_id ?? -1)?.trim() ?? '';
  const father = byId.get(data.value.father_cultivar_id ?? -1)?.trim() ?? '';
  return capitalize(mother) + capitalize(father);
});

function applySuggestedName() {
  if (suggestedName.value) {
    data.value.name = suggestedName.value;
  }
}

function capitalize(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}
</script>
