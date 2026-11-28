<template>
  <PageLayout>
    <EntityContainer
      v-model:search="search"
      v-model:pagination="pagination"
      v-model:visible-columns="visibleColumns"
      :title="t('pollen.title', 2)"
      :search-placeholder="t('pollen.searchPlaceholder')"
      :rows="data?.pollen || []"
      :loading="fetching"
      :all-columns="columns"
      list-entities-path="/pollen"
      add-entity-path="/pollen/new"
      :view-entity-path-getter="(id) => `/pollen/${id}`"
      :is-exporting="isExporting"
      :export-progress="exportProgress"
      @scanned-qr="onScannedQr"
      @export="onExport"
    >
      <template #body-cell-label_id="cellProps">
        <q-td :props="cellProps">
          <EntityLabelId :label-id="cellProps.value" entity-type="pollen" />
        </q-td>
      </template>
    </EntityContainer>
  </PageLayout>
  <router-view name="modal" />
</template>

<script setup lang="ts">
import PageLayout from 'src/layouts/PageLayout.vue';
import { useQuery } from '@urql/vue';
import type { ResultOf } from 'src/graphql';
import { graphql } from 'src/graphql';
import { computed, watch } from 'vue';
import { useI18n } from 'src/composables/useI18n';
import EntityContainer from 'src/components/Entity/EntityContainer.vue';
import { pollenFragment } from 'src/components/Pollen/pollenFragment';
import { useEntityIndexHooks } from 'src/composables/useEntityIndexHooks';
import { useTimestampColumns } from 'src/composables/useTimestampColumns';
import { useEntityTableColumns } from 'src/components/Entity/List/useEntityTableColumns';
import { useExport } from 'src/composables/useExport';
import { useIdColumn } from 'src/composables/useIdColumn';
import EntityLabelId from 'src/components/Entity/EntityLabelId.vue';
import { pollenLabelIdUtils } from 'src/utils/labelIdUtils';
import { useOpenScannedEntity } from 'src/composables/useOpenScannedEntity';

const { t, d } = useI18n();

const query = graphql(
  `
    query Pollen(
      $limit: Int!
      $offset: Int!
      $orderBy: [pollen_order_by!]
      $where: pollen_bool_exp
      $PollenWithCultivar: Boolean = true
      $CultivarWithLot: Boolean = false
      $LotWithOrchard: Boolean = false
      $LotWithCrossing: Boolean = false
    ) {
      pollen_aggregate(where: $where) {
        aggregate {
          count
        }
      }
      pollen(
        where: $where
        limit: $limit
        offset: $offset
        order_by: $orderBy
      ) {
        ...pollenFragment
      }
    }
  `,
  [pollenFragment],
);

const {
  search,
  pagination,
  variables: _variables,
} = useEntityIndexHooks<typeof query>();

const searchedLabelId = computed(() =>
  pollenLabelIdUtils.parseSearchTerm(search.value),
);

const variables = computed(() => ({
  ..._variables.value,
  where: {
    _or: [
      { name: { _ilike: `%${search.value}%` } },
      {
        cultivar: {
          display_name: { _ilike: `%${search.value.replaceAll('.', '%.%')}%` },
        },
      },
      ...(searchedLabelId.value
        ? [{ label_id: { _eq: searchedLabelId.value } }]
        : []),
    ],
  },
}));

const { data, fetching, error } = await useQuery({
  query,
  variables,
  context: { additionalTypenames: ['pollen'] },
});

const pollenCount = computed(
  () => data.value?.pollen_aggregate?.aggregate?.count || 0,
);

type Pollen = ResultOf<typeof query>['pollen'][0];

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
    label: t('pollen.fields.labelId'),
    align: 'left' as const,
    field: 'label_id',
    sortable: true,
  },
  {
    name: 'cultivar.display_name',
    label: t('pollen.fields.cultivarName'),
    align: 'left' as const,
    field: (row: Pollen) => row.cultivar?.display_name,
    sortable: true,
  },
  {
    name: 'date_harvested',
    label: t('pollen.fields.dateHarvested'),
    align: 'left' as const,
    field: 'date_harvested',
    format: (v: Pollen['date_harvested']) => (v ? d(v, 'Ymd') : ''),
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
  entityType: 'pollen',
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
  pollenCount,
  (newValue) => {
    pagination.value.rowsNumber = newValue;
  },
  { immediate: true },
);

const queryPollenIdByScannedCode = graphql(`
  query PollenIdByScannedCode($where: pollen_bool_exp!) {
    pollen(where: $where) {
      id
    }
  }
`);

const onScannedQr = useOpenScannedEntity({
  target: 'pollen',
  query: queryPollenIdByScannedCode,
  where: (filter) => filter,
  getId: (data) => data.pollen[0]?.id,
  path: '/pollen',
  search,
});

const {
  exportDataAndWriteNewXLSX: onExport,
  isExporting,
  exportProgress,
} = useExport({
  entityName: 'pollen',
  query,
  variables,
  visibleColumns,
  columns,
  title: t('pollen.title', 2),
});
</script>
