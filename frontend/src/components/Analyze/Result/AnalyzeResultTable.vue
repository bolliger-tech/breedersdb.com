<template>
  <EntityListTable
    v-model:pagination="pagination"
    v-model:visible-columns="visibleColumns"
    :rows="rows"
    :loading="loading"
    :all-columns="allColumns"
    :data-is-fresh="dataIsFresh"
    header-height="72px"
    :is-exporting="isExporting"
    :export-progress="exportProgress"
    @row-click="onRowClick"
    @export="onExport"
  >
    <template #column-selector-before-options>
      <AnalyzeResultTableAddColumnsFromForm
        v-model:visible-columns="visibleColumns"
      />
    </template>
    <template #column-selector-option="{ opt, itemProps }">
      <q-item
        v-bind="itemProps"
        :class="{ 'select-option--disabled-entity': opt.column.isDisabled }"
      >
        <q-item-section>
          <q-item-label class="row align-center no-wrap">
            <AnalyzeResultTableColumnLabel
              :label="opt.label"
              orientation="horizontal"
            />
            <BaseDisabledBadge v-if="opt.column.isDisabled" class="q-ml-sm" />
          </q-item-label>
        </q-item-section>
      </q-item>
    </template>

    <template #header-cell-label="{ col }">
      <AnalyzeResultTableColumnLabel
        :label="col.label"
        orientation="vertical"
      />
    </template>

    <template #body-cell="cellProps">
      <AnalyzeResultTableCell :cell-props="cellProps" />
    </template>
  </EntityListTable>
</template>

<script lang="ts" setup>
import type { QTableColumn, QTableProps } from 'quasar';
import AnalyzeResultTableCell from './AnalyzeResultTableCell.vue';
import type { AnalyzeCachedAttributionsFields } from './filterToQuery';
import EntityListTable from 'src/components/Entity/List/EntityListTable.vue';
import AnalyzeResultTableColumnLabel from 'components/Analyze/Result/AnalyzeResultTableColumnLabel.vue';
import { BaseTable } from '../Filter/filterNode';
import { useRouter } from 'vue-router';
import type { EntityExportButtonProps } from 'src/components/Entity/EntityExportButton.vue';
import AnalyzeResultTableAddColumnsFromForm from './AnalyzeResultTableAddColumnsFromForm.vue';
import BaseDisabledBadge from 'src/components/Base/BaseDisabledBadge.vue';

export interface AnalyzeResultTableProps extends AnalyzeResultTablePropsWithoutModel {
  visibleColumns: string[];
  pagination: NonNullable<QTableProps['pagination']>;
}

interface AnalyzeResultTablePropsWithoutModel extends EntityExportButtonProps {
  rows: {
    id: number;
    [key: `attributes.${number}`]: AnalyzeCachedAttributionsFields[];
    [key: string]: null | number | string | AnalyzeCachedAttributionsFields[];
  }[];
  loading: boolean;
  allColumns: QTableColumn[];
  dataIsFresh: boolean;
  baseTable: BaseTable;
}

export type AnalyzeResultTableRequestDataParams = Parameters<
  NonNullable<QTableProps['onRequest']>
>[0];

const props = withDefaults(defineProps<AnalyzeResultTablePropsWithoutModel>(), {
  loading: false,
});
const visibleColumns = defineModel<string[]>('visibleColumns', {
  required: true,
});
const pagination = defineModel<QTableProps['pagination']>('pagination', {
  required: true,
});

const router = useRouter();
async function onRowClick(row: AnalyzeResultTableProps['rows'][0]) {
  if (props.baseTable === BaseTable.Attributions) {
    throw new Error('Attributions must not be the base table for results.');
  }

  const routes = {
    [BaseTable.Plants]: '/plants',
    [BaseTable.PlantGroups]: '/groups',
    [BaseTable.Cultivars]: '/cultivars',
    [BaseTable.Lots]: '/lots',
    [BaseTable.Crossings]: '/crossings',
  };

  await router.push(`${routes[props.baseTable]}/${row.id}`);
}
</script>
