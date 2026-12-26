<template>
  <div class="row items-center justify-between no-wrap">
    <h1 class="q-mr-lg">
      <template v-if="analysisId !== 'new'">{{ name }}</template>
      <template v-else>{{ t('analyze.header.new') }}</template>
    </h1>
    <div class="row no-wrap justify-center content-center">
      <q-btn
        color="primary"
        :title="t('base.save')"
        :loading="saving"
        :disable="saving"
        flat
        icon="save"
        round
        @click="save"
      />
      <AnalyzeHeaderMoreMenu
        :analysis-id="analysisId"
        :saving="saving"
        @rename="showNameDialog = true"
        @duplicate="onDuplicate"
        @deleted="onDeleted"
      />
      <q-btn
        color="primary"
        :title="t('base.close')"
        :loading="saving"
        :disable="saving"
        flat
        icon="close"
        round
        @click="$router.push(pathWithoutId)"
      />
    </div>
  </div>
  <BaseGraphqlError v-if="saveError" :error="saveError" />
  <AnalyzeHeaderNote ref="noteRef" v-model="note" />
  <AnalyzeHeaderNameDialog
    v-model:show="showNameDialog"
    v-model:name="name"
    :analysis-id="analysisId"
    :base-table="baseTable"
    @save="save"
  />
</template>

<script lang="ts" setup>
import { useI18n } from 'src/composables/useI18n';
import AnalyzeHeaderMoreMenu from './AnalyzeHeaderMoreMenu.vue';
import type { FilterNode } from 'src/components/Analyze/Filter/filterNode';
import { BaseTable } from 'src/components/Analyze/Filter/filterNode';
import { graphql } from 'src/graphql';
import { useMutation } from '@urql/vue';
import type { AnalysisFragment } from 'src/components/Analyze/analysisFragment';
import { analysisFragment } from 'src/components/Analyze/analysisFragment';
import { ref, computed, nextTick } from 'vue';
import type { AnalysisBaseTables } from 'src/graphql';
import BaseGraphqlError from 'src/components/Base/BaseGraphqlError.vue';
import AnalyzeHeaderNameDialog from './AnalyzeHeaderNameDialog.vue';
import { useRouter, useRoute, onBeforeRouteLeave } from 'vue-router';
import AnalyzeHeaderNote from './AnalyzeHeaderNote.vue';
import type { InitialAnalyzeData } from 'src/components/Analyze/AnalyzeView.vue';
import { is } from 'quasar';

export interface AnalyzeHeaderProps {
  analysisId: 'new' | number;
  name: string;
  note: string | null;
  baseTable: Exclude<BaseTable, BaseTable.Attributions>;
  baseFilter: FilterNode | undefined;
  attributionFilter: FilterNode | undefined;
  visibleColumns: string[] | undefined;
  initialData: InitialAnalyzeData;
}

const props = defineProps<AnalyzeHeaderProps>();

const name = ref(props.name);
const note = ref(props.note);

const baseTable = computed<AnalysisBaseTables>(() => {
  switch (props.baseTable) {
    case BaseTable.Cultivars:
      return 'CULTIVARS';
    case BaseTable.Crossings:
      return 'CROSSINGS';
    case BaseTable.Lots:
      return 'LOTS';
    case BaseTable.PlantGroups:
      return 'PLANT_GROUPS';
    case BaseTable.Plants:
      return 'PLANTS';
  }
  // @ts-expect-error don't move into switch so ts complains if we add a new base table
  throw new Error('Invalid base table');
});

const router = useRouter();
const route = useRoute();

const pathWithoutId = computed(() => route.path.replace(/\/(\d+|new)$/, ''));

const editMutation = graphql(
  `
    mutation EditQuery(
      $id: Int!
      $name: citext!
      $note: String
      $baseTable: analysis_base_tables_enum!
      $baseFilter: jsonb
      $attributionFilter: jsonb
      $visibleColumns: [String!]
    ) {
      update_analyses_by_pk(
        pk_columns: { id: $id }
        _set: {
          name: $name
          note: $note
          base_table: $baseTable
          base_filter: $baseFilter
          attribution_filter: $attributionFilter
          visible_columns: $visibleColumns
        }
      ) {
        ...analysisFragment
      }
    }
  `,
  [analysisFragment],
);

const {
  fetching: savingEdit,
  error: saveEditError,
  ...urqlEdit
} = useMutation(editMutation);

const insertMutation = graphql(
  `
    mutation InsertQuery(
      $name: citext!
      $note: String
      $baseTable: analysis_base_tables_enum!
      $baseFilter: jsonb
      $attributionFilter: jsonb
      $visibleColumns: [String!]
    ) {
      insert_analyses_one(
        object: {
          name: $name
          note: $note
          base_table: $baseTable
          base_filter: $baseFilter
          attribution_filter: $attributionFilter
          visible_columns: $visibleColumns
        }
      ) {
        ...analysisFragment
      }
    }
  `,
  [analysisFragment],
);

const {
  fetching: savingInsert,
  error: saveInsertError,
  ...urqlInsert
} = useMutation(insertMutation);

function filterToPojo(filter: FilterNode | undefined) {
  return filter ? JSON.parse(JSON.stringify(filter)) : null;
}

function getMutationVariables(id: number | undefined = undefined) {
  return {
    ...(id ? { id } : {}),
    name: name.value,
    note: note.value,
    baseTable: baseTable.value,
    baseFilter: filterToPojo(props.baseFilter),
    attributionFilter: filterToPojo(props.attributionFilter),
    visibleColumns: props.visibleColumns || null,
  };
}

const savedData = ref(props.initialData);
const showNameDialog = ref(false);
const noteRef = ref<InstanceType<typeof AnalyzeHeaderNote> | null>(null);

async function save() {
  if (!(await noteRef.value?.validate())) {
    await noteRef.value?.focus();
    return;
  }

  if (!name.value) {
    showNameDialog.value = true;
    return;
  }

  let newId: number | undefined = undefined;
  let respData: AnalysisFragment | undefined;

  if (props.analysisId === 'new') {
    const resp = await urqlInsert.executeMutation(getMutationVariables());
    newId = resp.data?.insert_analyses_one?.id;
    respData = resp.data?.insert_analyses_one || undefined;
  } else {
    const resp = await urqlEdit.executeMutation(
      getMutationVariables(props.analysisId) as Required<
        ReturnType<typeof getMutationVariables>
      >,
    );
    respData = resp.data?.update_analyses_by_pk || undefined;
  }

  await nextTick();
  if (saveError.value) {
    return;
  }

  saveInsertError.value = undefined;
  saveEditError.value = undefined;

  if (respData) {
    savedData.value = {
      id: respData.id,
      name: respData.name,
      note: respData.note,
      baseFilter: JSON.stringify(respData.base_filter),
      attributionFilter: JSON.stringify(respData.attribution_filter),
      visibleColumns: respData.visible_columns,
    };
  }

  if (props.analysisId === 'new') {
    if (newId) {
      await router.replace({
        path: `${pathWithoutId.value}/${newId.toString()}`,
        query: route.query,
      });
    }
  }
}

const saving = computed(() => savingInsert.value || savingEdit.value);
const saveError = computed(() => saveInsertError.value || saveEditError.value);

async function onDeleted() {
  await router.push({
    path: pathWithoutId.value,
  });
}

async function onDuplicate() {
  name.value = '';
  await router.push({
    path: `${pathWithoutId.value}/new`,
    query: route.query,
  });
}

function isDirty() {
  const current = getMutationVariables();
  const initial = savedData.value;

  // exclude id and baseTable as it can't change
  return !(
    current.name === initial.name &&
    current.note === initial.note &&
    is.deepEqual(
      current.baseFilter,
      JSON.parse(initial.baseFilter || 'null'),
    ) &&
    is.deepEqual(
      current.attributionFilter,
      JSON.parse(initial.attributionFilter || 'null'),
    ) &&
    is.deepEqual(current.visibleColumns, initial.visibleColumns)
  );
}

onBeforeRouteLeave((to, from) => {
  const isDuplication = to.path.endsWith('/new');
  const isInitialSave =
    typeof to.params.analysisId === 'string' &&
    to.path === from.path.replace(/\/new$/, `/${to.params.analysisId}`);
  const dirty = isDirty();

  if (!isDuplication && !isInitialSave && dirty) {
    const answer = window.confirm(t('analyze.header.leaveConfirmation'));
    if (!answer) return false;
  }
});

const { t } = useI18n();
</script>
