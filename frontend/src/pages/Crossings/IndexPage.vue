<template>
  <PageLayout>
    <EntityContainer
      v-model:search="search"
      v-model:pagination="pagination"
      v-model:visible-columns="visibleColumns"
      :title="t('crossings.title', 2)"
      :search-placeholder="t('entity.searchPlaceholderName')"
      :rows="data?.crossings || []"
      :loading="fetching"
      :all-columns="columns"
      list-entities-path="/crossings"
      add-entity-path="/crossings/new"
      :view-entity-path-getter="(id) => `/crossings/${id}`"
      :is-exporting="isExporting"
      :export-progress="exportProgress"
      @scanned-qr="onScannedQr"
      @export="onExport"
    >
      <template #body-cell-label_id="cellProps">
        <q-td :props="cellProps">
          <EntityLabelId :label-id="cellProps.value" entity-type="crossing" />
        </q-td>
      </template>
    </EntityContainer>
  </PageLayout>
</template>

<script setup lang="ts">
import PageLayout from 'src/layouts/PageLayout.vue';
import { useQuery } from '@urql/vue';
import type { ResultOf } from 'src/graphql';
import { graphql } from 'src/graphql';
import { computed, watch } from 'vue';
import { useI18n } from 'src/composables/useI18n';
import EntityContainer from 'src/components/Entity/EntityContainer.vue';
import { crossingFragment } from 'src/components/Crossing/crossingFragment';
import { useEntityIndexHooks } from 'src/composables/useEntityIndexHooks';
import { cultivarFragment } from 'src/components/Cultivar/cultivarFragment';
import { useTimestampColumns } from 'src/composables/useTimestampColumns';
import { useEntityTableColumns } from 'src/components/Entity/List/useEntityTableColumns';
import { useExport } from 'src/composables/useExport';
import { useIdColumn } from 'src/composables/useIdColumn';
import { useLabelIdColumn } from 'src/composables/useLabelIdColumn';
import EntityLabelId from 'src/components/Entity/EntityLabelId.vue';
import { crossingLabelIdUtils } from 'src/utils/labelIdUtils';
import { useOpenScannedEntity } from 'src/composables/useOpenScannedEntity';

const { t } = useI18n();

const query = graphql(
  `
    query Crossings(
      $limit: Int!
      $offset: Int!
      $orderBy: [crossings_order_by!]
      $where: crossings_bool_exp
      $CultivarWithLot: Boolean = false
      $LotWithOrchard: Boolean = false
      $LotWithCrossing: Boolean = false
    ) {
      crossings_aggregate(where: $where) {
        aggregate {
          count
        }
      }
      crossings(
        where: $where
        limit: $limit
        offset: $offset
        order_by: $orderBy
      ) {
        ...crossingFragment
        mother_cultivar {
          ...cultivarFragment
        }
        father_cultivar {
          ...cultivarFragment
        }
      }
    }
  `,
  [crossingFragment, cultivarFragment],
);

const {
  search,
  pagination,
  variables: _variables,
} = useEntityIndexHooks<typeof query>({
  labelIdUtils: crossingLabelIdUtils,
});

const variables = computed(() => ({
  ..._variables.value,
  where: {
    _and: [{ is_variety: { _eq: false } }, ..._variables.value.where._and],
  },
}));

const { data, fetching, error } = await useQuery({
  query,
  variables,
  context: { additionalTypenames: ['crossings'] },
});

const crossingsCount = computed(
  () => data.value?.crossings_aggregate?.aggregate?.count || 0,
);

type Crossing = ResultOf<typeof query>['crossings'][0];

const columns = [
  useIdColumn(),
  {
    name: 'name',
    label: t('entity.commonColumns.name'),
    align: 'left' as const,
    field: 'name',
    sortable: true,
  },
  useLabelIdColumn(),
  {
    name: 'mother_cultivar.display_name',
    label: t('crossings.fields.motherCultivar'),
    align: 'left' as const,
    field: (row: Crossing) => row.mother_cultivar?.display_name,
    sortable: true,
  },
  {
    name: 'father_cultivar.display_name',
    label: t('crossings.fields.fatherCultivar'),
    align: 'left' as const,
    field: (row: Crossing) => row.father_cultivar?.display_name,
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
  entityType: 'crossings',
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
  crossingsCount,
  (newValue) => {
    pagination.value.rowsNumber = newValue;
  },
  { immediate: true },
);

const queryCrossingIdByScannedCode = graphql(`
  query CrossingIdByScannedCode($where: crossings_bool_exp!) {
    crossings(where: { _and: [$where, { is_variety: { _eq: false } }] }) {
      id
    }
  }
`);

const onScannedQr = useOpenScannedEntity({
  target: 'crossing',
  query: queryCrossingIdByScannedCode,
  getId: (data) =>
    data.crossings.length === 1 ? data.crossings[0]?.id : undefined,
  path: '/crossings',
  search,
});

const {
  exportDataAndWriteNewXLSX: onExport,
  isExporting,
  exportProgress,
} = useExport({
  entityName: 'crossings',
  query,
  variables,
  visibleColumns,
  columns,
  title: t('crossings.title', 2),
});
</script>
