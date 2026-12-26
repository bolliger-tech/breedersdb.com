<template>
  <EntityContainer
    v-model:search="search"
    v-model:pagination="pagination"
    v-model:visible-columns="visibleColumns"
    :title="t('analyze.title', { entity: entityLabel })"
    :search-placeholder="t('entity.searchPlaceholderName')"
    :rows="data?.analyses || []"
    :loading="fetching"
    :all-columns="columns"
    :list-entities-path="`${entityPath}/analyze`"
    :add-entity-path="`${entityPath}/analyze/new`"
    :view-entity-path-getter="(id) => `${entityPath}/analyze/${id}`"
  />
</template>

<script setup lang="ts">
import EntityContainer from 'src/components/Entity/EntityContainer.vue';
import { useI18n } from 'src/composables/useI18n';
import { useQuery } from '@urql/vue';
import { graphql } from 'src/graphql';
import { analysisFragment } from 'src/components/Analyze/analysisFragment';
import { useEntityIndexHooks } from 'src/composables/useEntityIndexHooks';
import { computed, watch } from 'vue';
import { useQueryArg } from 'src/composables/useQueryArg';
import { useTimestampColumns } from 'src/composables/useTimestampColumns';

const props = defineProps<{
  entityLabel: string;
  entityPath: string;
  baseTable: string;
}>();

const { t } = useI18n();

const query = graphql(
  `
    query Analyses(
      $limit: Int!
      $offset: Int!
      $orderBy: [analyses_order_by!]
      $where: analyses_bool_exp!
    ) {
      analyses_aggregate {
        aggregate {
          count
        }
      }
      analyses(
        where: $where
        limit: $limit
        offset: $offset
        order_by: $orderBy
      ) {
        ...analysisFragment
      }
    }
  `,
  [analysisFragment],
);

const { search, pagination, variables } = useEntityIndexHooks<typeof query>();

const variablesWithBaseTable = computed(() => ({
  ...variables.value,
  where: {
    _and: [variables.value.where, { base_table: { _eq: props.baseTable } }],
  },
}));

const { data, fetching, error } = await useQuery({
  query,
  variables: variablesWithBaseTable,
  context: { additionalTypenames: ['analyses'] },
});

const analysesCount = computed(
  () => data.value?.analyses_aggregate?.aggregate?.count || 0,
);

const columns = [
  {
    name: 'name',
    label: t('entity.commonColumns.name'),
    align: 'left' as const,
    field: 'name',
    sortable: true,
  },
  ...useTimestampColumns(),
];

const { queryArg: visibleColumns } = useQueryArg<string[]>({
  key: 'col',
  defaultValue: columns.map((column) => column.name).slice(0, 3),
  replace: true,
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
  analysesCount,
  (newValue) => {
    pagination.value.rowsNumber = newValue;
  },
  { immediate: true },
);
</script>
