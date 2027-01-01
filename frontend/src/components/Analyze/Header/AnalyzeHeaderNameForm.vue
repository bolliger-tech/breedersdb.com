<template>
  <q-card style="min-width: 300px">
    <q-form @submit="emit('save', enteredName)">
      <q-card-section class="row items-center q-py-sm">
        <h2 class="q-ma-none nowrap-ellipsis" style="width: calc(100% - 34px)">
          {{ t('analyze.header.addName') }}
        </h2>
        <q-btn v-close-popup icon="close" flat round dense />
      </q-card-section>

      <q-separator />

      <q-card-section>
        <EntityInput
          v-model="enteredName"
          :rules="[
            (v: string | null | undefined) =>
              !!v ||
              t('base.validation.xIsRequired', {
                x: t('entity.commonColumns.name'),
              }),
            (val: string) =>
              /^[^/\n]{1,45}$/.test(val) ||
              t('base.validation.noSlashesOrNewLinesMaxLength', { max: 45 }),
            async (val: string) =>
              (await isUnique(val)) || t('base.validation.nameNotUnique'),
          ]"
          required
          :loading="isUniqueFetching"
          :label="t('entity.commonColumns.name')"
          trim
          debounce="300"
        />
      </q-card-section>

      <q-separator />
      <q-card-actions align="right">
        <q-btn v-close-popup flat :label="t('base.cancel')" color="primary" />
        <q-btn flat :label="t('base.save')" color="primary" type="submit" />
      </q-card-actions>
    </q-form>
  </q-card>
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import EntityInput from 'src/components/Entity/Edit/EntityInput.vue';
import { ref, computed } from 'vue';
import type { AnalysisBaseTables } from 'src/graphql';
import { useIsUnique } from 'src/composables/useIsUnique';

export interface AnalyzeHeaderNameFormProps {
  name: string;
  analysisId: 'new' | number;
  baseTable: AnalysisBaseTables;
}

const props = defineProps<AnalyzeHeaderNameFormProps>();
const emit = defineEmits<{ save: [name: string] }>();

const enteredName = ref(props.name);

const additionalWhere = computed(() => ({
  base_table: { _eq: props.baseTable },
}));

const { isUnique, fetching: isUniqueFetching } = useIsUnique({
  tableName: 'analyses',
  existingId:
    typeof props.analysisId === 'number' ? props.analysisId : undefined,
  additionalWhere,
});

const { t } = useI18n();
</script>
