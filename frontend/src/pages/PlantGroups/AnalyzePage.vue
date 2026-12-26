<template>
  <AnalyzeView :analysis-id="analysisId" :base-table="BaseTable.PlantGroups" />
</template>

<script setup lang="ts">
import AnalyzeView from 'src/components/Analyze/AnalyzeView.vue';
import { BaseTable } from 'src/components/Analyze/Filter/filterNode';

export interface AnalyzeViewPageProps {
  analysisId: 'new' | number;
}

defineProps<AnalyzeViewPageProps>();
</script>
