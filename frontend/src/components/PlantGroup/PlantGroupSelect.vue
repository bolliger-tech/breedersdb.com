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
    @input-value="($event) => (searchValue = $event)"
    @keydown.down="() => !hasOptions && autocreateRef?.focusNext()"
    @keydown.enter="() => !hasOptions && autocreateRef?.selectFirst()"
  >
    <template v-if="autocreate" #[`no-option`]>
      <PlantGroupSelectAutocreate
        ref="autocreateRef"
        :search-value="searchValue"
        @saving="savingAutocreate = $event"
        @save-error="saveAutocreateError = $event"
        @select="onAutocreateSelect"
      />
    </template>
    <template v-if="autocreate" #[`after-options`]>
      <PlantGroupSelectAutocreate
        :search-value="searchValue"
        hide-no-results
        @saving="savingAutocreate = $event"
        @save-error="saveAutocreateError = $event"
        @select="onAutocreateSelect"
      />
    </template>
  </EntitySelect>
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import { computed, nextTick, ref } from 'vue';
import { graphql } from 'src/graphql';
import type { CombinedError } from '@urql/vue';
import { useQuery } from '@urql/vue';
import type { EntitySelectProps } from '../Entity/Edit/EntitySelect.vue';
import EntitySelect from '../Entity/Edit/EntitySelect.vue';
import { focusInView } from 'src/utils/focusInView';
import PlantGroupSelectAutocreate from './PlantGroupSelectAutocreate.vue';
import type { ComponentExposed } from 'vue-component-type-helpers';

export type PlantGroupSelectPlantGroup = typeof plantGroup.value;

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

const plantGroupOptions = computed(() => data.value?.plant_groups ?? []);

const plantGroup = computed({
  get: () => plantGroupOptions.value.find((o) => o.id === modelValue.value),
  set: (plantGroup) => (modelValue.value = plantGroup?.id ?? null),
});

const { t } = useI18n();

const searchValue = ref('');
const renderKey = ref(0);
const savingAutocreate = ref(false);
const saveAutocreateError = ref<CombinedError | undefined>(undefined);
const autocreateRef = ref<InstanceType<
  typeof PlantGroupSelectAutocreate
> | null>(null);

// with existing options listed, the keyboard belongs to them: enter picks
// the first existing option instead of creating a plant group
const hasOptions = computed(
  () => !!plantGroupRef.value?.filteredOptions.length,
);

async function onAutocreateSelect(plantGroupId: number) {
  modelValue.value = plantGroupId;
  // wait for value propagation before rerendering
  await nextTick();
  // so many states to reset: better to rerender the whole component
  renderKey.value += 1;
}
</script>
