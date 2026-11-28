<template>
  <EntityPicker
    ref="inputRef"
    entity-type="cultivar"
    :error="error?.message"
    @input="
      {
        input = $event;
        loadCultivar();
      }
    "
  />
  <BaseGraphqlError v-if="fetchError" :error="fetchError" />
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import { ref, watch, nextTick, onBeforeUnmount } from 'vue';
import BaseGraphqlError from '../Base/BaseGraphqlError.vue';
import { computed } from 'vue';
import { graphql } from 'src/graphql';
import { useQuery } from '@urql/vue';
import type { CultivarFragment } from './cultivarFragment';
import { cultivarFragment } from './cultivarFragment';
import { onMounted } from 'vue';
import EntityPicker from 'src/components/Entity/EntityPicker.vue';

const emit = defineEmits<{
  cultivar: [data: CultivarFragment | null];
  fetching: [data: boolean];
}>();
onMounted(() => emit('cultivar', null));

const inputRef = ref<InstanceType<typeof EntityPicker> | null>(null);

defineExpose({
  loadEntity: async () => {
    inputRef.value?.emitInputs();
    await nextTick();
    await loadCultivar();
  },
  focus: () => {
    inputRef.value?.focus();
  },
});

const input = ref<{
  plantLabelId: string | null;
  plantGroupLabelId: string | null;
  cultivarLabelId: string | null;
  plantGroupId: number | null;
  cultivarId: number | null;
  lotId: number | null;
}>({
  plantLabelId: null,
  plantGroupLabelId: null,
  cultivarLabelId: null,
  plantGroupId: null,
  cultivarId: null,
  lotId: null,
});

const { t } = useI18n();

const error = computed<
  | {
      type: 'notFound';
      message: string;
    }
  | undefined
>(() => {
  if (
    data.value?.cultivars.length === 0 &&
    (input.value.plantLabelId ||
      input.value.plantGroupLabelId ||
      input.value.cultivarLabelId)
  )
    return {
      type: 'notFound',
      message: input.value.plantLabelId
        ? t('plants.errors.labelIdNotFound', {
            labelId: input.value.plantLabelId,
          })
        : input.value.plantGroupLabelId
          ? t('plantGroups.errors.labelIdNotFound', {
              labelId: input.value.plantGroupLabelId,
            })
          : t('cultivars.errors.labelIdNotFound', {
              labelId: input.value.cultivarLabelId,
            }),
    };
  return undefined;
});

const queryCultivarByPlantLabelId = graphql(
  `
    query CultivarByPlantLabelId(
      $labelId: citext!
      $CultivarWithLot: Boolean! = true
      $LotWithCrossing: Boolean! = true
      $LotWithOrchard: Boolean! = false
    ) {
      cultivars(
        where: { plant_groups: { plants: { label_id: { _eq: $labelId } } } }
      ) {
        ...cultivarFragment
      }
    }
  `,
  [cultivarFragment],
);
const queryCultivarByPlantGroupLabelId = graphql(
  `
    query CultivarByPlantGroupLabelId(
      $labelId: citext!
      $CultivarWithLot: Boolean! = true
      $LotWithCrossing: Boolean! = true
      $LotWithOrchard: Boolean! = false
    ) {
      cultivars(where: { plant_groups: { label_id: { _eq: $labelId } } }) {
        ...cultivarFragment
      }
    }
  `,
  [cultivarFragment],
);
const queryCultivarByLabelId = graphql(
  `
    query CultivarByLabelId(
      $labelId: citext!
      $CultivarWithLot: Boolean! = true
      $LotWithCrossing: Boolean! = true
      $LotWithOrchard: Boolean! = false
    ) {
      cultivars(where: { label_id: { _eq: $labelId } }) {
        ...cultivarFragment
      }
    }
  `,
  [cultivarFragment],
);
const queryCultivarByPlantGroupId = graphql(
  `
    query CultivarByPlantGroupId(
      $id: Int!
      $CultivarWithLot: Boolean! = true
      $LotWithCrossing: Boolean! = true
      $LotWithOrchard: Boolean! = false
    ) {
      cultivars(where: { plant_groups: { id: { _eq: $id } } }) {
        ...cultivarFragment
      }
    }
  `,
  [cultivarFragment],
);
const queryCultivarById = graphql(
  `
    query CultivarById(
      $id: Int!
      $CultivarWithLot: Boolean! = true
      $LotWithCrossing: Boolean! = true
      $LotWithOrchard: Boolean! = false
    ) {
      cultivars(where: { id: { _eq: $id } }) {
        ...cultivarFragment
      }
    }
  `,
  [cultivarFragment],
);
const query = computed(() =>
  input.value.cultivarId
    ? queryCultivarById
    : input.value.plantLabelId
      ? queryCultivarByPlantLabelId
      : input.value.plantGroupLabelId
        ? queryCultivarByPlantGroupLabelId
        : input.value.cultivarLabelId
          ? queryCultivarByLabelId
          : queryCultivarByPlantGroupId,
);

const labelIdForQuery = computed(() => ({
  labelId:
    input.value.plantLabelId ||
    input.value.plantGroupLabelId ||
    input.value.cultivarLabelId ||
    '',
}));
const entityIdForQuery = computed(() => ({
  id: input.value.cultivarId || input.value.plantGroupId || 0,
}));
const variables = computed(() =>
  entityIdForQuery.value.id > 0
    ? entityIdForQuery.value
    : labelIdForQuery.value,
);

const {
  fetching,
  data,
  error: fetchError,
  ...urql
} = await useQuery({
  query,
  // query and variables switch together at runtime, which urql can't type
  variables: variables as never,
  pause: true,
  context: { additionalTypenames: ['cultivars'] },
});

watch(fetching, (f) => emit('fetching', f));
onBeforeUnmount(() => emit('fetching', false));

watch(data, (d) => {
  if (d?.cultivars[0]) {
    emit('cultivar', d.cultivars[0]);
  }
});

async function loadCultivar() {
  if (
    !input.value.plantLabelId &&
    !input.value.plantGroupLabelId &&
    !input.value.cultivarLabelId &&
    !input.value.plantGroupId &&
    !input.value.cultivarId
  ) {
    emit('cultivar', null);
    return;
  }
  await nextTick(); // ensure the useQuery({variables}) is updated
  await urql.executeQuery();
}
</script>
