<template>
  <PageLayout>
    <EntityContainer
      v-model:tab="subset"
      v-model:search="search"
      v-model:pagination="pagination"
      v-model:visible-columns="visibleColumns"
      :title="t('cultivars.title', 2)"
      :tabs="tabs"
      :search-placeholder="searchPlaceholder"
      :rows="data?.cultivars || []"
      :loading="fetching"
      :all-columns="columns"
      list-entities-path="/cultivars"
      add-entity-path="/cultivars/new"
      :view-entity-path-getter="(id) => `/cultivars/${id}`"
      :is-exporting="isExporting"
      :export-progress="exportProgress"
      @scanned-qr="onScannedQr"
      @export="onExport"
    >
      <template #body-cell-label_id="cellProps">
        <q-td :props="cellProps">
          <EntityLabelId :label-id="cellProps.value" entity-type="cultivar" />
        </q-td>
      </template>
    </EntityContainer>
  </PageLayout>
</template>

<script setup lang="ts">
import PageLayout from 'src/layouts/PageLayout.vue';
import type { UseQueryArgs } from '@urql/vue';
import { useQuery } from '@urql/vue';
import type { ResultOf } from 'src/graphql';
import { graphql } from 'src/graphql';
import type { UnwrapRef } from 'vue';
import { computed, watch, ref, nextTick } from 'vue';
import { useI18n } from 'src/composables/useI18n';
import { useQueryArg } from 'src/composables/useQueryArg';
import EntityContainer from 'src/components/Entity/EntityContainer.vue';
import { cultivarFragment } from 'src/components/Cultivar/cultivarFragment';
import { useEntityIndexHooks } from 'src/composables/useEntityIndexHooks';
import { useRouter } from 'vue-router';
import { uppercaseFirstLetter } from 'src/utils/stringUtils';
import { useTimestampColumns } from 'src/composables/useTimestampColumns';
import { useEntityTableColumns } from 'src/components/Entity/List/useEntityTableColumns';
import { useExport } from 'src/composables/useExport';
import { useIdColumn } from 'src/composables/useIdColumn';
import type { ScannedEntityType } from 'src/utils/scannedCodeUtils';
import { useAcceptScannedCode } from 'src/composables/useAcceptScannedCode';
import EntityLabelId from 'src/components/Entity/EntityLabelId.vue';
import { cultivarLabelIdUtils } from 'src/utils/labelIdUtils';

const { t } = useI18n();

const query = graphql(
  `
    query Cultivars(
      $limit: Int!
      $offset: Int!
      $orderBy: [cultivars_order_by!]
      $where: cultivars_bool_exp
      $CultivarWithLot: Boolean = true
      $LotWithOrchard: Boolean = false
      $LotWithCrossing: Boolean = false
    ) {
      cultivars_aggregate(where: $where) {
        aggregate {
          count
        }
      }
      cultivars(
        where: $where
        limit: $limit
        offset: $offset
        order_by: $orderBy
      ) {
        ...cultivarFragment
      }
    }
  `,
  [cultivarFragment],
);

const { queryArg: subset } = useQueryArg<
  'breeders_cultivars' | 'varieties' | 'all'
>({
  key: 'tab',
  defaultValue: 'breeders_cultivars',
  replace: true,
});
const tabs = computed<{ value: UnwrapRef<typeof subset>; label: string }[]>(
  () => [
    {
      value: 'breeders_cultivars',
      label: uppercaseFirstLetter(t('cultivars.breedersCultivar', 2)),
    },
    {
      value: 'varieties',
      label: uppercaseFirstLetter(t('cultivars.variety', 2)),
    },
    { value: 'all', label: t('entity.tabs.all') },
  ],
);

const searchPlaceholder = computed(() => {
  if (subset.value === 'breeders_cultivars') {
    return t('cultivars.searchPlaceholder.subset', {
      subset: t('cultivars.breedersCultivar', 2),
    });
  } else if (subset.value === 'varieties') {
    return t('cultivars.searchPlaceholder.subset', {
      subset: t('cultivars.variety', 2),
    });
  }
  return t('cultivars.searchPlaceholder.all');
});

const {
  search,
  pagination,
  variables: _variables,
} = useEntityIndexHooks<typeof query>({
  defaultSortBy: 'display_name',
});

const variables = computed(() => {
  const where: UseQueryArgs<typeof query>['variables'] = { _and: [] };

  if (subset.value === 'breeders_cultivars') {
    where._and.push({ is_variety: { _eq: false } });
  } else if (subset.value === 'varieties') {
    where._and.push({ is_variety: { _eq: true } });
  }

  if (search.value) {
    const or: UseQueryArgs<typeof query>['variables'] = { _or: [] };

    or._or.push(
      { display_name: { _ilike: `%${search.value.replaceAll('.', '%.%')}%` } },
      { acronym: { _ilike: `%${search.value}%` } },
    );

    if (search.value.match(/^C?\d+$/i)) {
      or._or.push({
        label_id: {
          _eq: cultivarLabelIdUtils.addPrefix(
            cultivarLabelIdUtils.zeroFill(search.value.toLocaleUpperCase()),
          ),
        },
      });
    }

    const searchNumber = parseInt(search.value);
    if (!isNaN(searchNumber)) {
      or._or.push({ id: { _eq: searchNumber } });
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
  context: { additionalTypenames: ['cultivars'] },
});

const cultivarsCount = computed(
  () => data.value?.cultivars_aggregate?.aggregate?.count || 0,
);

type Cultivar = ResultOf<typeof query>['cultivars'][0];

const columns = computed(() => [
  useIdColumn(),
  {
    name: 'display_name',
    label: t('entity.commonColumns.displayName'),
    align: 'left' as const,
    field: 'display_name',
    sortable: true,
  },
  {
    name: 'label_id',
    label: t('cultivars.fields.labelId'),
    align: 'left' as const,
    field: 'label_id',
    sortable: true,
  },
  {
    name: 'acronym',
    label: t('cultivars.fields.acronym'),
    align: 'left' as const,
    field: 'acronym',
    sortable: true,
  },
  ...(subset.value === 'breeders_cultivars'
    ? []
    : [
        {
          name: 'breeder',
          label: t('cultivars.fields.breeder'),
          align: 'left' as const,
          field: 'breeder',
          sortable: true,
        },
      ]),
  ...(subset.value === 'varieties'
    ? []
    : [
        {
          name: 'lot.display_name',
          label: t('cultivars.fields.lot'),
          align: 'left' as const,
          field: (row: Cultivar) =>
            row.is_variety ? '' : row.lot?.display_name,
          sortable: true,
        },
      ]),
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
]);

const { visibleColumns } = useEntityTableColumns({
  entityType: 'cultivars',
  defaultColumns: columns.value.map((column) => column.name),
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
  cultivarsCount,
  (newValue) => {
    pagination.value.rowsNumber = newValue;
  },
  { immediate: true },
);

const router = useRouter();

const queryCultivarIdByPlantGroupLabelId = graphql(`
  query CultivarIdByPlantGroupLabelId($labelId: citext!) {
    plant_groups(where: { label_id: { _eq: $labelId } }) {
      id
      cultivar_id
    }
  }
`);
const queryCultivarIdByPlantLabelId = graphql(`
  query CultivarIdByPlantLabelId($labelId: citext!) {
    plants(where: { label_id: { _eq: $labelId } }) {
      id
      plant_group {
        id
        cultivar_id
      }
    }
  }
`);
const scannedLabelId = ref({ labelId: '' });
const scannedEntityType = ref<ScannedEntityType | null>(null);
const queryCultivarId = computed(() =>
  scannedEntityType.value === 'plantGroup'
    ? queryCultivarIdByPlantGroupLabelId
    : queryCultivarIdByPlantLabelId,
);

const urql = await useQuery({
  query: queryCultivarId,
  variables: scannedLabelId,
  pause: true,
  context: { additionalTypenames: ['plants'] },
});

const acceptScannedCode = useAcceptScannedCode('cultivar');

async function onScannedQr(code: string) {
  scannedEntityType.value = acceptScannedCode(code);
  if (!scannedEntityType.value) {
    return;
  }

  // cultivar codes can't be resolved yet
  if (scannedEntityType.value === 'cultivar') {
    search.value = code;
    return;
  }

  scannedLabelId.value.labelId = code;
  await nextTick();
  const { data } = await urql.executeQuery();
  const id =
    data.value?.plant_groups?.[0]?.cultivar_id ||
    (data.value as unknown as ResultOf<typeof queryCultivarIdByPlantLabelId>)
      ?.plants?.[0]?.plant_group.cultivar_id;

  if (id) {
    await router.push({ path: `/cultivars/${id}` });
  } else {
    search.value = code;
  }
}

const {
  exportDataAndWriteNewXLSX: onExport,
  isExporting,
  exportProgress,
} = useExport({
  entityName: 'cultivars',
  query,
  variables,
  visibleColumns,
  columns,
  title: t('cultivars.title', 2),
  subsetLabel: computed(
    () => tabs.value.find((t) => t.value === subset.value)?.label,
  ),
});
</script>
