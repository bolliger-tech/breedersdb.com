<template>
  <EntitySelect
    ref="plantGroupRef"
    :key="renderKey"
    v-model="plantGroup"
    :label="t('plants.fields.plantGroup')"
    :options="plantGroupOptions"
    option-value="id"
    option-label="display_name"
    :loading="fetching || savingAutocreate || loading"
    :error="error || saveAutocreateError"
    :required="required"
    :rules="rules"
    filter-with-wildcards-around-dots
    @filter="($event) => (searchValue = $event)"
    @keydown.down="(event: KeyboardEvent) => onKeydownArrow(event, 1)"
    @keydown.up="(event: KeyboardEvent) => onKeydownArrow(event, -1)"
    @keydown.enter="onKeydownEnter"
  >
    <template v-if="autocreate" #no-option>
      <PlantGroupSelectAutocreate
        ref="noOptionAutocreateRef"
        :search-value="searchValue"
        :highlighted="highlightedProposition"
        @saving="savingAutocreate = $event"
        @save-error="saveAutocreateError = $event"
        @select="onAutocreateSelect"
        @highlight="highlightProposition"
      />
    </template>
    <template v-if="autocreate" #after-options>
      <PlantGroupSelectAutocreate
        ref="afterOptionsAutocreateRef"
        :search-value="searchValue"
        hide-no-results
        :highlighted="highlightedProposition"
        @saving="savingAutocreate = $event"
        @save-error="saveAutocreateError = $event"
        @select="onAutocreateSelect"
        @highlight="highlightProposition"
      />
    </template>
  </EntitySelect>
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import { computed, nextTick, ref, watch } from 'vue';
import { graphql } from 'src/graphql';
import type { CombinedError } from '@urql/vue';
import { useQuery } from '@urql/vue';
import type { EntitySelectProps } from '../Entity/Edit/EntitySelect.vue';
import EntitySelect from '../Entity/Edit/EntitySelect.vue';
import { focusInView } from 'src/utils/focusInView';
import PlantGroupSelectAutocreate from './PlantGroupSelectAutocreate.vue';
import type { ComponentExposed } from 'vue-component-type-helpers';

export interface PlantGroupSelectProps {
  required?: boolean;
  includeId?: number | undefined;
  autocreate?: boolean;
  rules?: EntitySelectProps<unknown>['rules'];
  loading?: boolean;
}
const props = defineProps<PlantGroupSelectProps>();

const plantGroupRef = ref<ComponentExposed<typeof EntitySelect> | null>(null);

defineExpose({
  validate: () => plantGroupRef.value?.validate(),
  focus: () => plantGroupRef.value && focusInView(plantGroupRef.value),
});

const modelValue = defineModel<number | null>({ required: true });

const variables = computed(() => ({
  where: {
    _or: [
      { disabled: { _eq: false } },
      ...(props.includeId ? [{ id: { _eq: props.includeId } }] : []),
    ],
  },
}));

const query = graphql(`
  query PlantGroups($where: plant_groups_bool_exp!) {
    plant_groups(where: $where, order_by: { display_name: asc }) {
      id
      display_name
      cultivar_id
    }
  }
`);

const { data, error, fetching } = useQuery({
  query,
  variables,
  requestPolicy: 'cache-and-network',
  context: { additionalTypenames: ['plant_groups'] },
});

type PlantGroupOption = NonNullable<typeof data.value>['plant_groups'][number];
const savingAutocreate = ref(false);
// new options may unmount the propositions, which would lose the result of a
// running save
const plantGroupOptions = computed<PlantGroupOption[]>((current) =>
  savingAutocreate.value && current
    ? current
    : (data.value?.plant_groups ?? []),
);

const plantGroup = computed({
  get: () => plantGroupOptions.value.find((o) => o.id === modelValue.value),
  set: (plantGroup) => (modelValue.value = plantGroup?.id ?? null),
});

const { t } = useI18n();

const searchValue = ref('');
const renderKey = ref(0);
const saveAutocreateError = ref<CombinedError | undefined>(undefined);
type AutocreateInstance = InstanceType<typeof PlantGroupSelectAutocreate>;
// without existing options, the select renders no-option, else after-options
const noOptionAutocreateRef = ref<AutocreateInstance | null>(null);
const afterOptionsAutocreateRef = ref<AutocreateInstance | null>(null);

const hasOptions = computed(
  () => !!plantGroupRef.value?.filteredOptions.length,
);

const autocreateRef = computed(() =>
  hasOptions.value
    ? afterOptionsAutocreateRef.value
    : noOptionAutocreateRef.value,
);

// the select highlights its options itself, the propositions below them are
// highlighted from here. the focus stays in the input. only one of both is
// ever highlighted.
const userHighlightedProposition = ref<number | null>(null);
watch(searchValue, () => (userHighlightedProposition.value = null));
// the highlight is an index, which would point to another proposition in a
// changed list
watch(
  () => autocreateRef.value?.propositions,
  () => (userHighlightedProposition.value = null),
);
watch(
  () => plantGroupRef.value?.getOptionIndex(),
  (optionIndex) => {
    if (optionIndex !== undefined && optionIndex !== -1) {
      userHighlightedProposition.value = null;
    }
  },
);

// without existing options, enter creates the first proposition
const highlightedProposition = computed(
  () => userHighlightedProposition.value ?? (hasOptions.value ? null : 0),
);

function highlightProposition(index: number) {
  userHighlightedProposition.value = index;
  plantGroupRef.value?.setOptionIndex(-1);
}

// arrow keys cycle through the options, then the propositions
function onKeydownArrow(event: KeyboardEvent, step: 1 | -1) {
  const propositionCount: number = autocreateRef.value?.propositionCount ?? 0;
  if (!propositionCount) return;

  const optionCount = plantGroupRef.value?.filteredOptions.length ?? 0;
  const proposition = highlightedProposition.value;

  if (proposition !== null) {
    const next = proposition + step;
    if (next >= 0 && next < propositionCount) {
      highlightProposition(next);
      autocreateRef.value?.scrollIntoView(next);
      event.preventDefault();
      return;
    }

    if (optionCount) {
      // the select moves on from no highlighted option to its first or last
      userHighlightedProposition.value = null;
      return;
    }

    const wrapped = (next + propositionCount) % propositionCount;
    highlightProposition(wrapped);
    autocreateRef.value?.scrollIntoView(wrapped);
    event.preventDefault();
    return;
  }

  const edgeOption = step === 1 ? optionCount - 1 : 0;
  if (plantGroupRef.value?.getOptionIndex() !== edgeOption) return;

  // the select moves on to no highlighted option and restores the typed term
  const edgeProposition = step === 1 ? 0 : propositionCount - 1;
  userHighlightedProposition.value = edgeProposition;
  autocreateRef.value?.scrollIntoView(edgeProposition);
}

function onKeydownEnter(event: KeyboardEvent) {
  const proposition = highlightedProposition.value;
  if (proposition === null) return;

  // the propositions follow the debounced filter, so they may still belong
  // to the previously typed term. the select would close its menu, so the
  // propositions of the typed term would only show after reopening it.
  const typed = (event.target as HTMLInputElement).value;
  if (typed !== searchValue.value || autocreateRef.value?.fetching) {
    event.preventDefault();
    return;
  }

  const propositionCount: number = autocreateRef.value?.propositionCount ?? 0;
  if (proposition >= propositionCount) return;

  // the select would close its menu, which unmounts the propositions before
  // the created plant group is selected
  event.preventDefault();
  autocreateRef.value?.selectAt(proposition);
}

async function onAutocreateSelect(plantGroupId: number) {
  modelValue.value = plantGroupId;
  // wait for value propagation before rerendering
  await nextTick();
  // so many states to reset: better to rerender the whole component
  renderKey.value += 1;
}
</script>
