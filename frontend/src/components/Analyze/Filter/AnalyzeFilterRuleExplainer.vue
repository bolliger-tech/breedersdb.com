<template>
  <BaseMessage v-if="rule && rule.isValid" type="info" class="text-body2">
    <strong>{{ t('analyze.filter.explainer.title') }}</strong>
    {{ explainer }}
  </BaseMessage>
  <BaseMessage
    v-else
    type="error"
    :message="t('analyze.filter.explainer.invalidRule')"
    class="text-body2"
  />
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { FilterRule } from './filterRule';
import { useI18n } from 'src/composables/useI18n';
import { useEntityName } from 'src/composables/useEntityName';
import { ColumnTypes } from 'src/utils/columnTypes';
import { BaseTable } from './filterNode';
import BaseMessage from 'src/components/Base/BaseMessage.vue';

interface AnalyzeFilterRuleExplainerProps {
  rule?: FilterRule | undefined;
  baseTable: BaseTable;
}

const props = defineProps<AnalyzeFilterRuleExplainerProps>();

const { t } = useI18n();

const column = computed(() => {
  return props.rule?.column?.tableColumnLabel || '';
});
const operator = computed(() => {
  return props.rule?.operator?.labelKey ? t(props.rule.operator?.labelKey) : '';
});
const term = computed(() => {
  switch (props.rule?.type) {
    case ColumnTypes.String:
    case ColumnTypes.Citext:
    case ColumnTypes.Integer:
    case ColumnTypes.Rating:
    case ColumnTypes.Float:
    case ColumnTypes.Enum:
      return props.rule?.term?.value || '';
    case ColumnTypes.Date:
      try {
        return new Date(props.rule?.term?.value as string).toLocaleDateString();
      } catch {
        return '';
      }
    case ColumnTypes.DateTime:
      try {
        return new Date(props.rule?.term?.value as string).toLocaleString();
      } catch {
        return '';
      }
    case ColumnTypes.Time:
      try {
        return new Date(props.rule?.term?.value as string).toLocaleTimeString();
      } catch {
        return '';
      }
    default:
      return '';
  }
});

const { getEntityName } = useEntityName();

const messageKey = computed(() => {
  if (props.rule?.tableName === 'cached_attributions') {
    return 'analyze.filter.explainer.attributionValue';
  }
  if (!props.rule?.isAttribute) {
    return 'analyze.filter.explainer.entity';
  }

  const withNoAttributions = props.rule.includeEntitiesWithoutAttributions;
  switch (props.baseTable) {
    // attributions of cultivars and plant groups include those of their
    // subentities
    case BaseTable.Cultivars:
      return withNoAttributions
        ? 'analyze.filter.explainer.cultivarAttributeWithNoAttributions'
        : 'analyze.filter.explainer.cultivarAttribute';
    case BaseTable.PlantGroups:
      return withNoAttributions
        ? 'analyze.filter.explainer.plantGroupAttributeWithNoAttributions'
        : 'analyze.filter.explainer.plantGroupAttribute';
    default:
      return withNoAttributions
        ? 'analyze.filter.explainer.attributeWithNoAttributions'
        : 'analyze.filter.explainer.attribute';
  }
});

const explainer = computed(() =>
  t(messageKey.value, {
    entity: getEntityName({ table: props.baseTable, plural: true }),
    column: column.value,
    operator: operator.value,
    term: term.value,
  }),
);
</script>
