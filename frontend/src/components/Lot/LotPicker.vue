<template>
  <EntityPicker
    ref="inputRef"
    entity-type="lot"
    :error="error?.message"
    :fetch-error="fetchError"
    @input="
      {
        input = $event;
        loadLot();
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
import type { LotFragment } from './lotFragment';
import { lotFragment } from './lotFragment';
import { onMounted } from 'vue';
import EntityPicker from 'src/components/Entity/EntityPicker.vue';
import {
  formatLabelIdNotFoundMessage,
  isPickedLabelId,
  makePickedEntityWhere,
  type PickedEntity,
} from 'src/utils/scannedCodeUtils';

const emit = defineEmits<{
  lot: [data: LotFragment | null];
  fetching: [data: boolean];
}>();
onMounted(() => emit('lot', null));

const inputRef = ref<InstanceType<typeof EntityPicker> | null>(null);

defineExpose({
  loadEntity: async () => {
    inputRef.value?.emitInputs();
    await nextTick();
    await loadLot();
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
  if (data.value?.lots.length === 0 && isPickedLabelId(input.value))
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
    query LotByPickedEntity(
      $where: lots_bool_exp!
      $LotWithCrossing: Boolean! = true
      $LotWithOrchard: Boolean! = false
    ) {
      lots(where: $where) {
        ...lotFragment
      }
    }
  `,
  [lotFragment],
);
const variables = computed(() => ({
  where: makePickedEntityWhere(input.value, 'lot'),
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
  context: { additionalTypenames: ['lots'] },
});

watch(fetching, (f) => emit('fetching', f));
onBeforeUnmount(() => emit('fetching', false));

watch(data, (d) => {
  if (d?.lots[0]) {
    emit('lot', d.lots[0]);
  }
});

async function loadLot() {
  if (!input.value) {
    emit('lot', null);
    return;
  }
  await nextTick(); // ensure the useQuery({variables}) is updated
  await urql.executeQuery();
}
</script>
