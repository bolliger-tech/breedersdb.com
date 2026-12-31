<template>
  <EntityFetchWrapper :error="error" :fetching="fetching">
    <PlantRowModalEdit
      v-if="plantRow"
      :plant-row="plantRow"
      :title="t('base.new')"
    />
  </EntityFetchWrapper>
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import type { PlantRowInsertInput } from 'src/components/PlantRow/PlantRowModalEdit.vue';
import PlantRowModalEdit from 'src/components/PlantRow/PlantRowModalEdit.vue';
import EntityFetchWrapper from 'src/components/Entity/EntityFetchWrapper.vue';
import { useQuery } from '@urql/vue';
import { plantRowFragment } from 'src/components/PlantRow/plantRowFragment';
import { graphql } from 'src/graphql';
import { computed } from 'vue';

const props = defineProps<{ templateId?: number; entityId: 'new' }>();

const emptyPlantRow: PlantRowInsertInput = {
  name: '',
  disabled: false,
  date_created: null,
  date_disabled: null,
  note: null,
};

const query = graphql(
  `
    query PlantRow($id: Int!) {
      plant_rows_by_pk(id: $id) {
        ...plantRowFragment
        orchard {
          id
          disabled
        }
      }
    }
  `,
  [plantRowFragment],
);

const { data, error, fetching } = useQuery({
  query,
  // paused without a templateId
  variables: { id: props.templateId! },
  context: { additionalTypenames: ['plant_rows'] },
  pause: !props.templateId,
  // the form reads the template only once, so an outdated one could bring in
  // a reference to a record that is disabled by now
  requestPolicy: 'network-only',
});

const plantRow = computed(() => {
  if (props.templateId) {
    if (!data.value?.plant_rows_by_pk) {
      return;
    }
    return {
      ...emptyPlantRow,
      date_created: data.value.plant_rows_by_pk.date_created,
      ...(!data.value.plant_rows_by_pk.orchard.disabled && {
        orchard_id: data.value.plant_rows_by_pk.orchard_id,
      }),
    };
  } else {
    return emptyPlantRow;
  }
});

const { t } = useI18n();
</script>
