<template>
  <EntityButtonDelete
    :message="
      t('base.deleteConfirmation', { entity: t('base.entityName.attribution') })
    "
    :error="error"
    :fetching="deleting"
    @delete="deleteAttributionValue"
    @reset-errors="resetErrors"
  />
</template>

<script setup lang="ts">
import { useMutation } from '@urql/vue';
import EntityButtonDelete from 'src/components/Entity/EntityButtonDelete.vue';
import { graphql } from 'src/graphql';
import { useI18n } from 'src/composables/useI18n';

export interface AttributionButtonDeleteProps {
  attributionValueId: number;
}
const props = defineProps<AttributionButtonDeleteProps>();

const emit = defineEmits<{
  deleted: [];
}>();

const {
  error,
  fetching: deleting,
  ...urqlDeleteAttributionValue
} = useMutation(
  graphql(`
    mutation DeleteAttributionValue($attributionValueId: Int!) {
      delete_attribution_values_by_pk(id: $attributionValueId) {
        id
      }
    }
  `),
);

function resetErrors() {
  error.value = undefined;
}

async function deleteAttributionValue() {
  const result = await urqlDeleteAttributionValue.executeMutation(
    { attributionValueId: props.attributionValueId },
    // deleting the last value also removes the attribution from the results
    { additionalTypenames: ['attributions', 'cached_attributions'] },
  );

  if (!result.data?.delete_attribution_values_by_pk) {
    console.error(
      `Failed to delete attribution value ${props.attributionValueId}`,
    );
  } else {
    emit('deleted');
  }
}

const { t } = useI18n();
</script>
