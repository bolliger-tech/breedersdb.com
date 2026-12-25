<template>
  <AnalyzeResultTableCellAttribution v-if="attributions.length > 0" aggregated>
    <template #label>
      {{ label }}
    </template>
    <template #[`overlay-title`]>
      <i18n-t
        keypath="analyze.result.aggTitle"
        tag="h4"
        class="row align-center text-body2 text-weight-bold title"
        scope="global"
      >
        <template #value>
          <AttributionValueChip aggregated max-width="80px">{{
            label
          }}</AttributionValueChip>&nbsp;
        </template>
        <template #theAggregation>
          {{ aggregationName }}
        </template>
      </i18n-t>
    </template>
    <template #[`overlay-body`]>
      <AnalyzeResultTableCellAttributionValue
        v-for="attribution of attributions"
        :key="attribution.id"
        :attribution="attribution"
      />
    </template>
  </AnalyzeResultTableCellAttribution>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { AnalyzeCachedAttributionsFields } from './filterToQuery';
import { useI18n } from 'src/composables/useI18n';
import AnalyzeResultTableCellAttribution from './AnalyzeResultTableCellAttribution.vue';
import AnalyzeResultTableCellAttributionValue from './AnalyzeResultTableCellAttributionValue.vue';
import { AttributionAggregation } from './attributionAggregationTypes';
import { formatAggregatedValue } from './formatAggregatedValue';
import AttributionValueChip from 'src/components/Attribution/AttributionValueChip.vue';

export interface AnalyzeResultTableCellAttributionValueAggregatedProps {
  attributions: AnalyzeCachedAttributionsFields[];
  aggregation: AttributionAggregation;
}

const props =
  defineProps<AnalyzeResultTableCellAttributionValueAggregatedProps>();

const { t, d, n } = useI18n();

const label = computed(() =>
  formatAggregatedValue({
    attributions: props.attributions,
    aggregation: props.aggregation,
    d,
    n,
    t,
  }),
);

const aggregationName = computed(() => {
  return {
    [AttributionAggregation.Count]: t('analyze.result.aggregations.theCount'),
    [AttributionAggregation.Max]: t('analyze.result.aggregations.theMax'),
    [AttributionAggregation.Min]: t('analyze.result.aggregations.theMin'),
    [AttributionAggregation.Mean]: t('analyze.result.aggregations.theMean'),
    [AttributionAggregation.Median]: t('analyze.result.aggregations.theMedian'),
    [AttributionAggregation.StdDev]: t('analyze.result.aggregations.theStdDev'),
  }[props.aggregation];
});
</script>

<style scoped>
.title {
  text-wrap: balance;
  margin: 0 0 0.75em 0;
}
</style>
