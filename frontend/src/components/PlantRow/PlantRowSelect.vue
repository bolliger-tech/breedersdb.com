<template>
  <EntitySelect
    ref="plantRowRef"
    v-model="plantRow"
    :label="t('plants.fields.plantRow')"
    :options="plantRowOptions"
    option-value="id"
    option-label="label"
    :loading="fetching"
    :error="error"
    :required="required"
  >
    <template #option="{ opt, itemProps }">
      <q-item v-bind="itemProps">
        <q-item-section>
          <q-item-label>
            <span class="text-muted"
              >{{ opt.orchard.name }}&nbsp;&nbsp;>&nbsp;&nbsp;</span
            >{{ opt.name }}
          </q-item-label>
        </q-item-section>
      </q-item>
    </template>
  </EntitySelect>
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import { computed, ref } from 'vue';
import { graphql } from 'src/graphql';
import { useQuery } from '@urql/vue';
import EntitySelect from '../Entity/Edit/EntitySelect.vue';
import { focusInView } from 'src/utils/focusInView';
import type { ComponentExposed } from 'vue-component-type-helpers';
import { makePlantRowName } from './plantRowName';

export interface PlantRowSelectProps {
  required?: boolean;
  includeId?: number | undefined;
}
const props = defineProps<PlantRowSelectProps>();

const plantRowRef = ref<ComponentExposed<typeof EntitySelect> | null>(null);

defineExpose({
  validate: () => plantRowRef.value?.validate(),
  focus: () => plantRowRef.value && focusInView(plantRowRef.value),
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
  query PlantRows($where: plant_rows_bool_exp!) {
    plant_rows(where: $where, order_by: { name: asc }) {
      id
      name
      orchard {
        id
        name
      }
    }
  }
`);

const { data, error, fetching } = useQuery({
  query,
  variables,
  requestPolicy: 'cache-and-network',
  context: { additionalTypenames: ['plant_rows'] },
});

const plantRowOptions = computed(
  () =>
    data.value?.plant_rows.map((plantRow) => ({
      ...plantRow,
      label: makePlantRowName(plantRow),
    })) ?? [],
);

const plantRow = computed<(typeof plantRowOptions.value)[0] | undefined>({
  get: () => plantRowOptions.value.find((o) => o.id === modelValue.value),
  set: (plantRow) => (modelValue.value = plantRow?.id ?? null),
});

const { t } = useI18n();
</script>
