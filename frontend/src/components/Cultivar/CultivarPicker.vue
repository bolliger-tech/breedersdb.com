<template>
  <EntityPicker
    ref="inputRef"
    entity-type="cultivar"
    :error="error?.message"
    :fetch-error="fetchError"
    allow-plant-label-id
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
import {
  formatLabelIdNotFoundMessage,
  isPickedLabelId,
  makePickedEntityWhere,
  type PickedEntity,
} from 'src/utils/scannedCodeUtils';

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

const input = ref<PickedEntity>(null);

const { t } = useI18n();

const error = computed<
  | {
      type: 'notFound';
      message: string;
    }
  | undefined
>(() => {
  if (data.value?.cultivars.length === 0 && isPickedLabelId(input.value))
    return {
      type: 'notFound',
      message: formatLabelIdNotFoundMessage(
        input.value.entityType,
        input.value.labelId,
        t,
      ),
    };
  return undefined;
});

const query = graphql(
  `
    query CultivarByPickedEntity(
      $where: cultivars_bool_exp!
      $CultivarWithLot: Boolean! = true
      $LotWithCrossing: Boolean! = true
      $LotWithOrchard: Boolean! = false
    ) {
      cultivars(where: $where) {
        ...cultivarFragment
      }
    }
  `,
  [cultivarFragment],
);
const variables = computed(() => ({
  where: makePickedEntityWhere(input.value, 'cultivar'),
}));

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
  if (!input.value) {
    emit('cultivar', null);
    return;
  }
  await nextTick(); // ensure the useQuery({variables}) is updated
  await urql.executeQuery();
}
</script>
