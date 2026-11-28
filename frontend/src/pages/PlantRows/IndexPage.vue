<template>
  <PageLayout>
    <EntityContainer
      v-model:tab="subset"
      v-model:search="search"
      v-model:pagination="pagination"
      v-model:visible-columns="visibleColumns"
      :title="t('plantRows.title', 2)"
      :tabs="tabs"
      :search-placeholder="t('plantRows.searchPlaceholder')"
      :rows="data?.plant_rows || []"
      :loading="fetching"
      :all-columns="columns"
      list-entities-path="/rows"
      add-entity-path="/rows/new"
      :view-entity-path-getter="(id) => `/rows/${id}`"
      :is-exporting="isExporting"
      :export-progress="exportProgress"
      @scanned-qr="onScannedQr"
      @export="onExport"
    >
      <template #body-cell-label_id="cellProps">
        <q-td :props="cellProps">
          <EntityLabelId :label-id="cellProps.value" entity-type="plantRow" />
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
import type { UnwrapRef } from 'vue';
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'src/composables/useI18n';
import { useQueryArg } from 'src/composables/useQueryArg';
import EntityContainer from 'src/components/Entity/EntityContainer.vue';
import { plantRowFragment } from 'src/components/PlantRow/plantRowFragment';
import { useEntityIndexHooks } from 'src/composables/useEntityIndexHooks';
import { useTimestampColumns } from 'src/composables/useTimestampColumns';
import { useEntityTableColumns } from 'src/components/Entity/List/useEntityTableColumns';
import { useExport } from 'src/composables/useExport';
import { useIdColumn } from 'src/composables/useIdColumn';
import EntityLabelId from 'src/components/Entity/EntityLabelId.vue';
import { plantRowLabelIdUtils } from 'src/utils/labelIdUtils';
import { useRouter } from 'vue-router';
import { useAcceptScannedCode } from 'src/composables/useAcceptScannedCode';

const { t, d } = useI18n();

const query = graphql(
  `
    query PlantRows(
      $limit: Int!
      $offset: Int!
      $orderBy: [plant_rows_order_by!]
      $where: plant_rows_bool_exp
    ) {
      plant_rows_aggregate(where: $where) {
        aggregate {
          count
        }
      }
      plant_rows(
        where: $where
        limit: $limit
        offset: $offset
        order_by: $orderBy
      ) {
        ...plantRowFragment
      }
    }
  `,
  [plantRowFragment],
);

const { queryArg: subset } = useQueryArg<'active' | 'disabled' | 'all'>({
  key: 'tab',
  defaultValue: 'active',
  replace: true,
});
const tabs = computed<{ value: UnwrapRef<typeof subset>; label: string }[]>(
  () => [
    { value: 'active', label: t('entity.tabs.active') },
    { value: 'disabled', label: t('entity.tabs.disabled') },
    { value: 'all', label: t('entity.tabs.all') },
  ],
);

const {
  search,
  pagination,
  variables: _variables,
} = useEntityIndexHooks<typeof query>({
  subset,
});

const variables = computed(() => {
  const where: UseQueryArgs<typeof query>['variables'] = { _and: [] };

  if (subset.value === 'active') {
    where._and.push({ disabled: { _eq: false } });
  } else if (subset.value === 'disabled') {
    where._and.push({ disabled: { _eq: true } });
  }

  if (search.value) {
    const or: UseQueryArgs<typeof query>['variables'] = { _or: [] };

    or._or.push({ name: { _ilike: `%${search.value}%` } });

    if (search.value.match(/^R?\d+$/i)) {
      const labelId = plantRowLabelIdUtils.addPrefix(
        plantRowLabelIdUtils.zeroFill(search.value.toLocaleUpperCase()),
      );
      or._or.push({
        label_id: {
          _eq: labelId,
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
  context: { additionalTypenames: ['plant_rows'] },
});

const plantRowsCount = computed(
  () => data.value?.plant_rows_aggregate?.aggregate?.count || 0,
);

type PlantRow = ResultOf<typeof query>['plant_rows'][0];

const columns = computed(() => [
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
    label: t('plantRows.fields.labelId'),
    align: 'left' as const,
    field: 'label_id',
    sortable: true,
  },
  {
    name: 'orchard.name',
    label: t('plantRows.fields.orchard'),
    align: 'left' as const,
    field: (row: PlantRow) => row.orchard.name,
    sortable: true,
  },
  {
    name: 'date_created',
    label: t('plantRows.fields.dateCreated'),
    align: 'left' as const,
    field: 'date_created',
    sortable: true,
    format: (v: PlantRow['date_created']) => (v ? d(v, 'Ymd') : ''),
  },
  ...(subset.value === 'disabled'
    ? [
        {
          name: 'date_eliminated',
          label: t('plantRows.fields.dateEliminated'),
          align: 'left' as const,
          field: 'date_eliminated',
          sortable: true,
          format: (v: PlantRow['date_eliminated']) => (v ? d(v, 'Ymd') : ''),
        },
      ]
    : []),
  {
    name: 'note',
    label: t('entity.commonColumns.note'),
    align: 'left' as const,
    field: 'note',
    sortable: true,
    maxWidth: 'clamp(300px, 30svw, 600px)',
    ellipsis: true,
  },
  ...(subset.value === 'all'
    ? [
        {
          name: 'disabled',
          label: t('entity.commonColumns.disabled'),
          field: 'disabled',
          sortable: true,
        },
      ]
    : []),
  ...useTimestampColumns(),
]);

const { visibleColumns } = useEntityTableColumns({
  entityType: 'plantRows',
  defaultColumns: columns.value
    .map((column) => column.name)
    .filter((name) => subset.value === 'all' || name !== 'disabled'),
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
  plantRowsCount,
  (newValue) => {
    pagination.value.rowsNumber = newValue;
  },
  { immediate: true },
);

const router = useRouter();

const queryPlantRowIdByScannedCode = graphql(`
  query PlantRowIdByScannedCode($where: plant_rows_bool_exp!) {
    plant_rows(where: $where) {
      id
    }
  }
`);
const scannedCodeVariables = ref<
  VariablesOf<typeof queryPlantRowIdByScannedCode>
>({
  where: {},
});

const urql = await useQuery({
  query: queryPlantRowIdByScannedCode,
  variables: scannedCodeVariables,
  pause: true,
  context: { additionalTypenames: ['plant_rows'] },
});

const acceptScannedCode = useAcceptScannedCode('plantRow');

async function onScannedQr(code: string) {
  if (!acceptScannedCode(code)) {
    return;
  }

  scannedCodeVariables.value.where = { label_id: { _eq: code } };
  await nextTick();
  const { data } = await urql.executeQuery();
  const id = data.value?.plant_rows?.[0]?.id;

  if (id) {
    await router.push({ path: `/rows/${id}` });
  } else {
    search.value = code;
  }
}

const {
  exportDataAndWriteNewXLSX: onExport,
  isExporting,
  exportProgress,
} = useExport({
  entityName: 'plant_rows',
  query,
  variables,
  visibleColumns,
  columns,
  title: t('plantRows.title', 2),
  subsetLabel: computed(
    () => tabs.value.find((t) => t.value === subset.value)?.label,
  ),
});
</script>
