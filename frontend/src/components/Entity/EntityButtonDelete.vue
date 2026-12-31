<template>
  <q-btn
    flat
    :label="label ? label : t('base.delete')"
    color="negative"
    :disable="disabled"
    :size="size"
    @click="confirm = true"
  />

  <q-dialog v-model="confirm" @hide="$emit('resetErrors')">
    <q-card>
      <q-card-section class="row items-center q-gutter-md">
        <BaseMessage
          v-if="foreignKeyError"
          type="error"
          :message="foreignKeyError"
          icon-size="xl"
        />
        <slot v-else name="message">
          <BaseMessage
            :type="error ? 'error' : 'warning'"
            :message="message || t('base.deleteConfirmation')"
            icon-size="xl"
          />
        </slot>
      </q-card-section>

      <template v-if="error && !foreignKeyError">
        <q-separator />
        <q-card-section>
          <BaseGraphqlError :error="error" />
        </q-card-section>
        <q-separator />
      </template>

      <q-card-actions align="right">
        <q-btn
          v-close-popup
          flat
          :label="foreignKeyError ? t('base.ok') : t('base.cancel')"
          color="primary"
        />
        <q-btn
          v-if="!error"
          flat
          :label="label ? label : t('base.delete')"
          :loading="fetching"
          color="negative"
          @click="$emit('delete')"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import { computed, ref } from 'vue';
import BaseGraphqlError from 'src/components/Base/BaseGraphqlError.vue';
import BaseMessage from 'src/components/Base/BaseMessage.vue';
import { type MessageSchema } from 'src/boot/i18n';
import { type QBtnProps } from 'quasar';
import type { CombinedError } from '@urql/vue';

export interface EntityButtonEliminateProps {
  label?: string | undefined;
  message?: string | undefined;
  error?: CombinedError | undefined;
  fetching?: boolean | undefined;
  disabled?: boolean | undefined;
  size?: QBtnProps['size'] | undefined;
}

const props = defineProps<EntityButtonEliminateProps>();

defineEmits<{
  delete: [];
  resetErrors: [];
}>();

const { t } = useI18n();

// Join and cache tables map to the entity the user knows them as.
const entityNameByTable: Partial<
  Record<string, keyof MessageSchema['base']['entityName']>
> = {
  crossings: 'crossing',
  lots: 'lot',
  cultivars: 'cultivar',
  plant_groups: 'plantGroup',
  plants: 'plant',
  plant_rows: 'plantRow',
  orchards: 'orchard',
  rootstocks: 'rootstock',
  graftings: 'grafting',
  pollen: 'pollen',
  mother_plants: 'motherPlant',
  attributes: 'attribute',
  attribution_forms: 'attributionForm',
  attribution_form_fields: 'attributionForm',
  attributions: 'attribution',
  attribution_values: 'attribution',
  cached_attributions: 'attribution',
};

const foreignKeyError = computed(() => {
  const regex =
    /Foreign key violation\..* on table "([^"]+)" violates foreign key constraint.* on table "([^"]+)"/i;

  if (!props.error?.message || !regex.test(props.error.message)) {
    return null;
  }

  const [, currentTable, foreignTable] = props.error.message.match(
    regex,
  ) as string[];

  if (!currentTable || !foreignTable) {
    // this should never happen
    throw new Error('Failed to parse foreign key error message');
  }

  const currentEntity = entityNameByTable[currentTable];
  const foreignEntity = entityNameByTable[foreignTable];

  // unknown tables fall through to the generic error display
  if (!currentEntity || !foreignEntity) {
    return null;
  }

  const entity = t(`base.entityName.${currentEntity}`, 1);

  // Plants can only be deleted through the API. In the UI, they can only be eliminated.
  if (foreignEntity === 'plant') {
    return t('base.deleteBlockedByPlants', { entity });
  }

  return t('base.deleteBlockedByDependants', {
    entity,
    dependants: t(`base.entityName.${foreignEntity}`, 2),
  });
});

const confirm = ref(false);

defineExpose({ close: () => (confirm.value = false) });
</script>
