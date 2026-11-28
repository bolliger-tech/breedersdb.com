<template>
  <span v-if="prefix" class="prefix">{{ prefix }}</span>
  <span v-if="leadingZeros.length > 0" class="leading-zeros">{{
    leadingZeros
  }}</span>
  <span class="significant-digits">{{ significantDigits }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import {
  plantLabelIdUtils,
  plantGroupLabelIdUtils,
  lotLabelIdUtils,
  cultivarLabelIdUtils,
  crossingLabelIdUtils,
  motherPlantLabelIdUtils,
  pollenLabelIdUtils,
  plantRowLabelIdUtils,
} from 'src/utils/labelIdUtils';

export interface EntityLabelIdProps {
  labelId: string;
  entityType:
    | 'plant'
    | 'plantGroup'
    | 'lot'
    | 'cultivar'
    | 'crossing'
    | 'motherPlant'
    | 'pollen'
    | 'plantRow';
}

const props = defineProps<EntityLabelIdProps>();

const utilsByEntityType = {
  plant: plantLabelIdUtils,
  plantGroup: plantGroupLabelIdUtils,
  lot: lotLabelIdUtils,
  cultivar: cultivarLabelIdUtils,
  crossing: crossingLabelIdUtils,
  motherPlant: motherPlantLabelIdUtils,
  pollen: pollenLabelIdUtils,
  plantRow: plantRowLabelIdUtils,
};

const utils = computed(() => utilsByEntityType[props.entityType]);

const prefix = computed(() => utils.value.getPrefix(props.labelId));
const leadingZeros = computed(() =>
  utils.value.getLeadingZeroes(props.labelId),
);
const significantDigits = computed(() =>
  utils.value.getSignificantDigits(props.labelId),
);
</script>

<style lang="scss" scoped>
.prefix {
  opacity: 0.5;
  font-weight: bold;
}

.leading-zeros {
  opacity: 0.5;
  font-weight: normal;
}

.significant-digits {
  font-weight: bold;
}
</style>
