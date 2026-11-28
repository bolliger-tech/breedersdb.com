<template>
  <EntityModalEdit
    :entity="lot"
    :insert-mutation="insertMutation"
    :edit-mutation="editMutation"
    :edit-mutation-context="{
      additionalTypenames: ['cultivars', 'plant_groups', 'plants'],
    }"
    index-path="/lots"
    sprite-icon="lot"
    :subtitle="t('lots.title', 1)"
    :make-label="hasQrTemplate() ? getLabel : undefined"
    @new-from-template="
      (templateId) => {
        $router.push({
          path: `/lots/new/${templateId}`,
          query: $route.query,
        });
      }
    "
  >
    <template #form="{ setFormRef, onChange }">
      <LotEntityForm
        :ref="(el) => setFormRef(el)"
        :lot="lot"
        :is-variety="isVariety"
        @change="onChange"
      />
    </template>

    <template #action-left>
      <LotButtonDelete
        v-if="'id' in lot"
        :lot-id="lot.id"
        @deleted="() => $router.push({ path: '/lots', query: $route.query })"
      />
      <div v-else></div>
    </template>
  </EntityModalEdit>
</template>

<script setup lang="ts">
import type { LotFragment } from 'src/components/Lot/lotFragment';
import { lotFragment } from 'src/components/Lot/lotFragment';
import { graphql } from 'src/graphql';
import LotButtonDelete from 'src/components/Lot/LotButtonDelete.vue';
import LotEntityForm from 'src/components/Lot/LotEntityForm.vue';
import EntityModalEdit from 'src/components/Entity/EntityModalEdit.vue';
import { useI18n } from 'src/composables/useI18n';
import { makeQrLabelOrThrow, hasQrTemplate } from 'src/utils/labelUtils';
import { useGetEntityById } from 'src/composables/useGetEntityById';

export type LotEditInput = Omit<
  LotFragment,
  | 'created'
  | 'modified'
  | 'crossing'
  | 'orchard'
  | 'full_name'
  | 'display_name'
  | 'label_id'
  | 'is_variety'
>;
export type LotInsertInput = Omit<
  LotEditInput,
  'id' | 'orchard_id' | 'crossing_id'
> &
  Partial<Pick<LotEditInput, 'orchard_id' | 'crossing_id'>>;

export interface LotModalEditProps {
  lot: LotEditInput | LotInsertInput;
  isVariety: boolean;
}

defineProps<LotModalEditProps>();

const insertMutation = graphql(
  `
    mutation InsertLot(
      $entity: lots_insert_input!
      $LotWithOrchard: Boolean! = false
      $LotWithCrossing: Boolean! = false
    ) {
      insert_lots_one(object: $entity) {
        ...lotFragment
      }
    }
  `,
  [lotFragment],
);

const editMutation = graphql(
  `
    mutation UpdateLot(
      $id: Int!
      $entity: lots_set_input!
      $LotWithOrchard: Boolean! = false
      $LotWithCrossing: Boolean! = false
    ) {
      update_lots_by_pk(pk_columns: { id: $id }, _set: $entity) {
        ...lotFragment
      }
    }
  `,
  [lotFragment],
);

const { t } = useI18n();

const labelQuery = graphql(`
  query LotLabel($id: Int!) {
    lots_by_pk(id: $id) {
      id
      label_id
      display_name
    }
  }
`);

const { getEntity } = useGetEntityById({
  query: labelQuery,
  additionalTypenames: ['lots'],
});

async function getLabel(id: number) {
  const entity = (await getEntity(id)).value?.lots_by_pk;
  return makeQrLabelOrThrow(entity?.label_id, entity?.display_name);
}
</script>
