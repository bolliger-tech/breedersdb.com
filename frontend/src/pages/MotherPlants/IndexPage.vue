<template>
  <PageLayout>
    <EntityContainer
      v-model:search="search"
      v-model:pagination="pagination"
      v-model:visible-columns="visibleColumns"
      :title="t('motherPlants.title', 2)"
      :search-placeholder="t('motherPlants.searchPlaceholder')"
      :rows="data?.mother_plants || []"
      :loading="fetching"
      :all-columns="columns"
      list-entities-path="/mother-plants"
      add-entity-path="/mother-plants/new"
      :view-entity-path-getter="(id) => `/mother-plants/${id}`"
      :is-exporting="isExporting"
      :export-progress="exportProgress"
      @scanned-qr="onScannedQr"
      @export="onExport"
    >
      <template #body-cell-label_id="cellProps">
        <q-td :props="cellProps">
          <EntityLabelId
            :label-id="cellProps.value"
            entity-type="motherPlant"
          />
        </q-td>
      </template>
      <template #[`body-cell-plant.label_id`]="cellProps">
        <q-td :props="cellProps">
          <EntityLabelId :label-id="cellProps.value" entity-type="plant" />
        </q-td>
      </template>
    </EntityContainer>
  </PageLayout>
</template>

<script setup lang="ts">
import PageLayout from 'src/layouts/PageLayout.vue';
import type { UseQueryArgs } from '@urql/vue';
import { useQuery } from '@urql/vue';
import type { ResultOf, VariablesOf } from 'src/graphql';
import { graphql } from 'src/graphql';
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'src/composables/useI18n';
import EntityContainer from 'src/components/Entity/EntityContainer.vue';
import { motherPlantFragment } from 'src/components/MotherPlant/motherPlantFragment';
import { useEntityIndexHooks } from 'src/composables/useEntityIndexHooks';
import { useTimestampColumns } from 'src/composables/useTimestampColumns';
import EntityLabelId from 'src/components/Entity/EntityLabelId.vue';
import { useEntityTableColumns } from 'src/components/Entity/List/useEntityTableColumns';
import { useExport } from 'src/composables/useExport';
import { useIdColumn } from 'src/composables/useIdColumn';
import { useAcceptScannedCode } from 'src/composables/useAcceptScannedCode';
import { motherPlantLabelIdUtils } from 'src/utils/labelIdUtils';
import { useRouter } from 'vue-router';

const { t, n, d } = useI18n();

const query = graphql(
  `
    query MotherPlants(
      $limit: Int!
      $offset: Int!
      $orderBy: [mother_plants_order_by!]
      $where: mother_plants_bool_exp
      $MotherPlantWithPlant: Boolean = true
      $MotherPlantWithCrossing: Boolean = true
      $MotherPlantWithPollen: Boolean = true
      $PollenWithCultivar: Boolean = false
      $PlantWithSegments: Boolean = false
      $CultivarWithLot: Boolean = false
      $LotWithOrchard: Boolean = false
      $LotWithCrossing: Boolean = false
    ) {
      mother_plants_aggregate(where: $where) {
        aggregate {
          count
        }
      }
      mother_plants(
        where: $where
        limit: $limit
        offset: $offset
        order_by: $orderBy
      ) {
        ...motherPlantFragment
      }
    }
  `,
  [motherPlantFragment],
);

const {
  search,
  pagination,
  variables: _variables,
} = useEntityIndexHooks<typeof query>();

const variables = computed(() => {
  const where: UseQueryArgs<typeof query>['variables'] = { _and: [] };

  if (search.value) {
    const or: UseQueryArgs<typeof query>['variables'] = { _or: [] };

    or._or.push(
      { name: { _ilike: `%${search.value}%` } },
      { crossing: { name: { _ilike: `%${search.value}%` } } },
      { plant: { label_id: { _ilike: `%${search.value}%` } } },
    );

    // digits alone are plant label IDs, which this page also searches
    if (search.value.match(/^M\d+$/i)) {
      or._or.push({
        label_id: {
          _eq: motherPlantLabelIdUtils.addPrefix(
            motherPlantLabelIdUtils.zeroFill(search.value.toLocaleUpperCase()),
          ),
        },
      });
    }

    where._and.push(or);
  }

  return {
    ..._variables.value,
    where,
  };
});

const { data, fetching, error } = await useQuery({
  query,
  variables,
  context: { additionalTypenames: ['mother_plants'] },
});

const motherPlantsCount = computed(
  () => data.value?.mother_plants_aggregate?.aggregate?.count || 0,
);

type MotherPlant = ResultOf<typeof query>['mother_plants'][0];

const columns = [
  useIdColumn(),
  {
    name: 'name',
    label: t('entity.commonColumns.name'),
    align: 'left' as const,
    field: 'name',
    sortable: true,
  },
  {
    name: 'label_id',
    label: t('motherPlants.fields.labelId'),
    align: 'left' as const,
    field: 'label_id',
    sortable: true,
  },
  {
    name: 'crossing.name',
    label: t('motherPlants.fields.crossing'),
    align: 'left' as const,
    field: (row: MotherPlant) => row.crossing?.name,
    sortable: true,
  },
  {
    name: 'plant.label_id',
    label: t('motherPlants.fields.plant'),
    align: 'left' as const,
    field: (row: MotherPlant) => row.plant?.label_id,
    sortable: true,
  },
  {
    name: 'date_impregnated',
    label: t('motherPlants.fields.dateImpregnated'),
    align: 'left' as const,
    field: 'date_impregnated',
    sortable: true,
    format: (v: MotherPlant['date_impregnated']) => (v ? d(v, 'Ymd') : ''),
  },
  {
    name: 'pollen.name',
    label: t('motherPlants.fields.pollen'),
    align: 'left' as const,
    field: (row: MotherPlant) => row.pollen?.name,
    sortable: true,
  },
  {
    name: 'numb_flowers',
    label: t('motherPlants.fields.numbFlowers'),
    align: 'left' as const,
    field: 'numb_flowers',
    format: (v: MotherPlant['numb_flowers']) =>
      typeof v === 'number' ? n(v) : '',
    sortable: true,
  },
  {
    name: 'numb_fruits',
    label: t('motherPlants.fields.numbFruits'),
    align: 'left' as const,
    field: 'numb_fruits',
    format: (v: MotherPlant['numb_fruits']) =>
      typeof v === 'number' ? n(v) : '',
    sortable: true,
  },
  {
    name: 'date_fruits_harvested',
    label: t('motherPlants.fields.dateFruitsHarvested'),
    align: 'left' as const,
    field: 'date_fruits_harvested',
    sortable: true,
    format: (v: MotherPlant['date_fruits_harvested']) => (v ? d(v, 'Ymd') : ''),
  },
  {
    name: 'numb_seeds',
    label: t('motherPlants.fields.numbSeeds'),
    align: 'left' as const,
    field: 'numb_seeds',
    format: (v: MotherPlant['numb_seeds']) =>
      typeof v === 'number' ? n(v) : '',
    sortable: true,
  },
  {
    name: 'note',
    label: t('entity.commonColumns.note'),
    align: 'left' as const,
    field: 'note',
    sortable: true,
    maxWidth: 'clamp(300px, 30svw, 600px)',
    ellipsis: true,
  },
  ...useTimestampColumns(),
];

const { visibleColumns } = useEntityTableColumns({
  entityType: 'motherPlants',
  defaultColumns: columns.map((column) => column.name),
});

watch(
  error,
  (newValue) => {
    if (newValue) {
      throw newValue;
    }
  },
  { immediate: true },
);

watch(
  motherPlantsCount,
  (newValue) => {
    pagination.value.rowsNumber = newValue;
  },
  { immediate: true },
);

const router = useRouter();

const queryMotherPlantIdByScannedCode = graphql(`
  query MotherPlantIdByScannedCode($where: mother_plants_bool_exp!) {
    mother_plants(where: $where) {
      id
    }
  }
`);
const scannedCodeVariables = ref<
  VariablesOf<typeof queryMotherPlantIdByScannedCode>
>({
  where: {},
});

const urql = await useQuery({
  query: queryMotherPlantIdByScannedCode,
  variables: scannedCodeVariables,
  pause: true,
  context: { additionalTypenames: ['mother_plants'] },
});

const acceptScannedCode = useAcceptScannedCode('motherPlant');

async function onScannedQr(code: string) {
  const scannedEntityType = acceptScannedCode(code);
  if (!scannedEntityType) {
    return;
  }

  // plant codes search for the mother plants of the plant
  if (scannedEntityType === 'plant') {
    search.value = code;
    return;
  }

  scannedCodeVariables.value.where = { label_id: { _eq: code } };
  await nextTick();
  const { data } = await urql.executeQuery();
  const id = data.value?.mother_plants?.[0]?.id;

  if (id) {
    await router.push({ path: `/mother-plants/${id}` });
  } else {
    search.value = code;
  }
}

const {
  exportDataAndWriteNewXLSX: onExport,
  isExporting,
  exportProgress,
} = useExport({
  entityName: 'mother_plants',
  query,
  variables,
  visibleColumns,
  columns,
  title: t('motherPlants.title', 2),
});
</script>
