<template>
  <EntityInput
    ref="inputRef"
    v-model="labelId"
    :label="t('plants.fields.labelId')"
    :rules="rules"
    type="text"
    autocomplete="off"
    :hint="t('plants.hints.labelId')"
    debounce="300"
    :loading="fetching"
    reactive-rules
    required
    trim
    @blur="paddLabelId"
  >
    <template v-if="nextFreeLabelId" #error>
      <i18n-t
        keypath="plants.errors.labelIdNextFree"
        :values="{ labelId: nextFreeLabelId }"
        scope="global"
      >
        <template #labelId>
          <button
            v-ripple
            class="text-negative bg-transparent no-border cursor-pointer q-pa-none plant-label-id-next-free-button"
            @click="() => (labelId = nextFreeLabelId!)"
          >
            {{ nextFreeLabelId }}
          </button>
        </template>
      </i18n-t>
    </template>
  </EntityInput>
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import EntityInput from '../Entity/Edit/EntityInput.vue';
import { computed, ref } from 'vue';
import { watch } from 'vue';
import { nextTick } from 'vue';
import { graphql } from 'src/graphql';
import { useOneShotQuery } from 'src/composables/useOneShotQuery';
import type { ValidationRule } from 'quasar';
import { plantLabelIdUtils } from 'src/utils/labelIdUtils';
import { focusInView } from 'src/utils/focusInView';

export interface PlantLabelIdEditProps extends PlantLabelIdEditPropsWithoutModel {
  modelValue: string;
}

interface PlantLabelIdEditPropsWithoutModel {
  eliminated: boolean;
  storedLabelId: string;
}

const props = defineProps<PlantLabelIdEditPropsWithoutModel>();

const labelId = defineModel<string>({
  required: true,
});

const inputRef = ref<InstanceType<typeof EntityInput> | null>(null);
defineExpose({
  validate: () => inputRef.value?.validate(),
  focus: () => inputRef.value && focusInView(inputRef.value),
});

const { t } = useI18n();

function paddLabelId() {
  if (!labelId.value) {
    return;
  }
  const padded = plantLabelIdUtils.zeroFill(labelId.value);
  if (!plantLabelIdUtils.isValid(padded)) {
    return;
  }
  labelId.value = padded;
}

const uniqueQuery = graphql(`
  query NextFreeLabelId($label_id: citext!) {
    plants_next_free_label_id(args: { input_label_id: $label_id }) {
      label_id
    }
  }
`);

const { query: queryOnce, fetching } = useOneShotQuery();

// One entry per taken label ID, so that the message always belongs to the
// current value, even if an older check answers last.
const nextFreeByTakenLabelId = ref<Record<string, string>>({});
const nextFreeLabelId = computed(
  () => nextFreeByTakenLabelId.value[plantLabelIdUtils.zeroFill(labelId.value)],
);

async function uniqueRule(newLabelId: string) {
  if (
    !newLabelId ||
    plantLabelIdUtils.isPrefixed(newLabelId) ||
    newLabelId === props.storedLabelId
  ) {
    return true;
  }

  // check if the label id is unique in the database
  // if not, the next free label id is returned
  let result;
  try {
    result = await queryOnce(
      uniqueQuery,
      { label_id: newLabelId },
      {
        additionalTypenames: ['plants'],
        // someone else can take or free the label ID at any time
        requestPolicy: 'cache-and-network',
      },
    );
  } catch {
    // useOneShotQuery has logged the error
    return t('plants.errors.labelIdQueryError');
  }

  // The form was closed during the check. A pending save must not continue with
  // an unchecked label ID.
  if (!result) return false;

  const nextFree = result.data!.plants_next_free_label_id[0]!.label_id;
  if (nextFree === newLabelId) return true;

  nextFreeByTakenLabelId.value[newLabelId] = nextFree;
  // without a message, the input shows the "error" slot
  return false;
}

const rules = computed(() => {
  const rules: ValidationRule[] = [
    // not empty
    (val: string) =>
      !!val ||
      t('base.validation.xIsRequired', { x: t('plants.fields.labelId') }),

    // generally valid format
    (val: string) =>
      plantLabelIdUtils.isValid(plantLabelIdUtils.zeroFill(val)) ||
      t('plants.errors.labelId'),

    // prefix
    (val: string) =>
      (props.eliminated
        ? plantLabelIdUtils.isPrefixed(val)
        : !plantLabelIdUtils.isPrefixed(val)) || t('plants.errors.labelId'),
  ];

  // unique
  rules.push((val: string) => uniqueRule(plantLabelIdUtils.zeroFill(val)));

  return rules;
});

watch(
  () => props.eliminated,
  () => nextTick(() => inputRef.value?.validate()),
);
</script>

<style scoped lang="scss">
.plant-label-id-next-free-button {
  text-decoration: underline;
  transition: $button-transition;
}

.plant-label-id-next-free-button:hover {
  color: var(--q-primary) !important;
}
</style>
