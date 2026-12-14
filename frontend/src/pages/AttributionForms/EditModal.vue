<template>
  <EntityFetchWrapper :error="error" :fetching="fetching">
    <AttributionFormModalEdit
      v-if="attributionForm"
      :attribution-form="attributionForm"
      :title="t('base.edit')"
    />
  </EntityFetchWrapper>
</template>

<script setup lang="ts">
import { useQuery } from '@urql/vue';
import { attributionFormFieldFragment } from 'src/components/AttributionForm/attributionFormFragment';
import { graphql } from 'src/graphql';
import { computed } from 'vue';
import { useI18n } from 'src/composables/useI18n';
import AttributionFormModalEdit, {
  type AttributionFormEditInput,
} from 'src/components/AttributionForm/AttributionFormModalEdit.vue';
import EntityFetchWrapper from 'src/components/Entity/EntityFetchWrapper.vue';

const props = defineProps<{ entityId: number | string }>();

// don't use the attributionFormFragment: it omits the fields of disabled
// attributes, and saving deletes all fields that the editor doesn't hold.
const query = graphql(
  `
    query AttributionFormWithDisabledFields($id: Int!) {
      attribution_forms_by_pk(id: $id) {
        id
        name
        description
        disabled
        attribution_form_fields(order_by: { priority: asc }) {
          ...attributionFormFieldFragment
        }
      }
    }
  `,
  [attributionFormFieldFragment],
);

const { data, error, fetching } = useQuery({
  query,
  variables: { id: parseInt(props.entityId.toString()) },
  context: { additionalTypenames: ['attribution_forms'] },
});
const attributionForm = computed(
  () =>
    (data.value?.attribution_forms_by_pk ?? null) as AttributionFormEditInput,
);

const { t } = useI18n();
</script>
