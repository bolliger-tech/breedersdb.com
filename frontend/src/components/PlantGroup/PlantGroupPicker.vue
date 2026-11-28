<template>
  <EntityPicker
    ref="inputRef"
    entity-type="plantGroup"
    :error="error?.message"
    @input="
      {
        input = $event;
        loadPlantGroup();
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
import type { PlantGroupFragment } from './plantGroupFragment';
import { plantGroupFragment } from './plantGroupFragment';
import { onMounted } from 'vue';
import EntityPicker from 'src/components/Entity/EntityPicker.vue';

export interface PlantGroupPickerProps {
  rejectDisabled?: boolean;
}

const props = withDefaults(defineProps<PlantGroupPickerProps>(), {
  rejectDisabled: false,
});

const emit = defineEmits<{
  plantGroup: [data: PlantGroupFragment | null];
  fetching: [data: boolean];
}>();
onMounted(() => emit('plantGroup', null));

const inputRef = ref<InstanceType<typeof EntityPicker> | null>(null);

defineExpose({
  loadEntity: async () => {
    inputRef.value?.emitInputs();
    await nextTick();
    await loadPlantGroup();
  },
  focus: () => {
    inputRef.value?.focus();
  },
});

const input = ref<{
  plantLabelId: string | null;
  plantGroupLabelId: string | null;
  plantGroupId: number | null;
  cultivarId: number | null;
  lotId: number | null;
}>({
  plantLabelId: null,
  plantGroupLabelId: null,
  plantGroupId: null,
  cultivarId: null,
  lotId: null,
});

const { t } = useI18n();

const error = computed<
  | {
      type: 'notFound' | 'disabledNotAllowed';
      message: string;
    }
  | undefined
>(() => {
  if (
    data.value?.plant_groups.length === 0 &&
    (input.value.plantLabelId || input.value.plantGroupLabelId)
  )
    return {
      type: 'notFound',
      message: input.value.plantLabelId
        ? t('plants.errors.labelIdNotFound', {
            labelId: input.value.plantLabelId,
          })
        : t('plantGroups.errors.labelIdNotFound', {
            labelId: input.value.plantGroupLabelId,
          }),
    };

  if (data.value?.plant_groups[0]?.disabled && props.rejectDisabled)
    return {
      type: 'disabledNotAllowed',
      message: t('plantGroups.errors.disabledNotAllowed'),
    };

  return undefined;
});

const queryPlantGroupById = graphql(
  `
    query PlantGroupById(
      $id: Int!
      $PlantGroupWithCultivar: Boolean! = true
      $CultivarWithLot: Boolean! = true
      $LotWithCrossing: Boolean! = true
      $LotWithOrchard: Boolean! = false
    ) {
      plant_groups(where: { id: { _eq: $id } }) {
        ...plantGroupFragment
      }
    }
  `,
  [plantGroupFragment],
);
const queryPlantGroupByLabelId = graphql(
  `
    query PlantGroupByLabelId(
      $labelId: citext!
      $PlantGroupWithCultivar: Boolean! = true
      $CultivarWithLot: Boolean! = true
      $LotWithCrossing: Boolean! = true
      $LotWithOrchard: Boolean! = false
    ) {
      plant_groups(where: { label_id: { _eq: $labelId } }) {
        ...plantGroupFragment
      }
    }
  `,
  [plantGroupFragment],
);
const queryPlantGroupByPlantLabelId = graphql(
  `
    query PlantGroupByPlantLabelId(
      $labelId: citext!
      $PlantGroupWithCultivar: Boolean! = true
      $CultivarWithLot: Boolean! = true
      $LotWithCrossing: Boolean! = true
      $LotWithOrchard: Boolean! = false
    ) {
      plant_groups(where: { plants: { label_id: { _eq: $labelId } } }) {
        ...plantGroupFragment
      }
    }
  `,
  [plantGroupFragment],
);
const query = computed(() =>
  input.value.plantLabelId
    ? queryPlantGroupByPlantLabelId
    : input.value.plantGroupId
      ? queryPlantGroupById
      : queryPlantGroupByLabelId,
);
const labelIdForQuery = computed(() => ({
  labelId: input.value.plantLabelId || input.value.plantGroupLabelId || '',
}));
const plantGroupIdForQuery = computed(() => ({
  id: input.value.plantGroupId || 0,
}));
const variables = computed(() =>
  input.value.plantGroupId ? plantGroupIdForQuery.value : labelIdForQuery.value,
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
  context: { additionalTypenames: ['plant_groups'] },
});

watch(fetching, (f) => emit('fetching', f));
onBeforeUnmount(() => emit('fetching', false));

watch(data, (d) => {
  if (d?.plant_groups[0] && !d.plant_groups[0].disabled) {
    emit('plantGroup', d.plant_groups[0]);
  }
});

async function loadPlantGroup() {
  if (
    !input.value.plantLabelId &&
    !input.value.plantGroupLabelId &&
    !input.value.plantGroupId
  ) {
    emit('plantGroup', null);
    return;
  }
  await nextTick(); // ensure the useQuery({variables}) is updated
  await urql.executeQuery();
}
</script>
