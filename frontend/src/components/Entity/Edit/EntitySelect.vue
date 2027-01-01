<template>
  <BaseInputLabel ref="labelRef" :label="label" :explainer="explainer">
    <template v-if="$slots.explainer" #explainer>
      <slot name="explainer"></slot>
    </template>

    <q-select
      v-if="!error"
      ref="selectRef"
      v-model="modelValue"
      :bg-color="inputBgColor"
      :options="filteredOptions"
      :rules="rules"
      autocomplete="off"
      :option-value="optionValueKey"
      :option-label="optionLabelKey"
      :option-disable="optionDisable"
      dense
      outlined
      use-input
      fill-input
      hide-selected
      :clearable="clearable"
      :loading="loading"
      :hint="$slots.hint ? undefined : resolvedHint"
      :label="inlineLabel"
      :hide-bottom-space="hideBottomSpace"
      bottom-slots
      :readonly="readonly"
      :disable="disable"
      @popup-show="() => $q.platform.is.mobile && (inlineLabel = label)"
      @popup-hide="() => (inlineLabel = undefined)"
      @filter="filterOptions"
      @input-value="($event) => $emit('input-value', $event)"
      @keydown="onKeydown"
    >
      <template #no-option="noOptionProps">
        <slot name="no-option" v-bind="noOptionProps">
          <q-item>
            <q-item-section class="text-grey">
              <div v-if="loading && !filterFn">
                <q-spinner color="primary" />&nbsp;{{ t('base.loading') }}
              </div>
              <template v-else>
                {{ noOptionText || t('base.noResults') }}
              </template>
            </q-item-section>
          </q-item>
        </slot>
      </template>

      <template v-if="$slots.option" #option="option">
        <slot name="option" v-bind="option"></slot>
      </template>

      <template v-if="$slots.hint" #hint>
        <slot name="hint"></slot>
      </template>

      <template v-if="$slots['after-options']" #after-options>
        <slot name="after-options"></slot>
      </template>
    </q-select>

    <q-card v-else>
      <BaseGraphqlError :error="error" />
    </q-card>
  </BaseInputLabel>
</template>

<script setup lang="ts" generic="T extends { [key: string]: any }">
import BaseGraphqlError from 'src/components/Base/BaseGraphqlError.vue';
import type { QSelectProps, QSelectSlots } from 'quasar';
import { QSelect } from 'quasar';
import { useI18n } from 'src/composables/useI18n';
import {
  computed,
  nextTick,
  ref,
  watch,
  type Slot,
  type ShallowRef,
} from 'vue';
import { useInputBackground } from 'src/composables/useInputBackground';
import type { FilterSelectOptionsUpdateFn } from 'src/utils/selectOptionFilter';
import { filterSelectOptions } from 'src/utils/selectOptionFilter';
import { shallowRef } from 'vue';
import type { CombinedError } from '@urql/vue';
import BaseInputLabel from 'src/components/Base/BaseInputLabel.vue';
import { focusInView } from 'src/utils/focusInView';
import { useLocalizedSort } from 'src/composables/useLocalizedSort';

// for generic components we have to export all interfaces or none. else it currently throws an error
export interface EntitySelectProps<T> extends EntitySelectPropsWithoutModel<T> {
  modelValue: T | null | undefined;
}

// for generic components we have to export all interfaces or none. else it currently throws an error
export interface EntitySelectPropsWithoutModel<T> {
  label: string | undefined;
  required?: boolean | undefined;
  optionValue: keyof T;
  optionLabel: keyof T;
  options: T[];
  loading?: boolean | undefined;
  error?: CombinedError | null | undefined;
  clearable?: boolean | undefined;
  optionDisable?: QSelectProps['optionDisable'] | undefined;
  noSort?: boolean | undefined;
  explainer?: string | undefined;
  rules?: QSelectProps['rules'] | undefined;
  filterFn?:
    | ((
        value: string,
        update: FilterSelectOptionsUpdateFn,
        filteredOptions: ShallowRef<T[]>,
      ) => void)
    | undefined;
  noOptionText?: string | undefined;
  readonly?: QSelectProps['readonly'] | undefined;
  disable?: QSelectProps['disable'] | undefined;
  hint?: string | undefined;
  hideBottomSpace?: boolean | undefined;
  filterWithWildcardsAroundDots?: boolean | undefined;
}

const props = withDefaults(defineProps<EntitySelectPropsWithoutModel<T>>(), {
  required: false,
  loading: false,
  error: null,
  clearable: true,
  noSort: false,
  readonly: false,
  disable: false,
  filterWithWildcardsAroundDots: false,
});

defineSlots<{
  option: QSelectSlots['option'];
  explainer: Slot;
  hint: Slot;
  'after-options': QSelectSlots['after-options'];
  'no-option': QSelectSlots['no-option'];
}>();

const modelValue = defineModel<T | null | undefined>();

const emit = defineEmits<{
  'input-value': [value: string];
  filter: [value: string];
  keydown: [event: KeyboardEvent];
}>();

// q-select emits keydown a second time while the event bubbles through its
// wrapper. forward only the first one, which q-select emits before it handles
// the key
function onKeydown(event: KeyboardEvent) {
  if (event.target !== event.currentTarget) return;
  emit('keydown', event);
}

// see below for exposed methods

const { t } = useI18n();
const { localizedSortPredicate } = useLocalizedSort();

const options = computed(() => {
  return props.noSort
    ? props.options
    : props.options
        .slice()
        .sort((a: T, b: T) =>
          localizedSortPredicate(a[props.optionLabel], b[props.optionLabel]),
        );
});

const selectRef = ref<QSelect | null>(null);
const searchTerm = ref('');
const filteredOptions = shallowRef([...options.value]);

function filterOptions(
  searchValue: string,
  update: FilterSelectOptionsUpdateFn,
) {
  emit('filter', searchValue);
  if (props.filterFn) {
    props.filterFn(searchValue, update, filteredOptions);
  } else {
    searchTerm.value = searchValue;
    applySearchTerm(update);
  }
}

function applySearchTerm(update: FilterSelectOptionsUpdateFn) {
  filterSelectOptions({
    searchValue: searchTerm.value,
    update,
    allOptions: Object.freeze([...options.value]),
    filteredOptions,
    valueExtractorFn: (item) => item[props.optionLabel],
    withWildcardsAroundDots: props.filterWithWildcardsAroundDots,
  });
}

watch(options, () => {
  if (props.filterFn) return;
  applySearchTerm((...args) => void updateOptionsAndKeepHighlight(...args));
});

// the highlight of q-select is an index, which may point to another option in
// the changed list
async function updateOptionsAndKeepHighlight(
  ...[updateOptions, selectFirst]: Parameters<FilterSelectOptionsUpdateFn>
) {
  const select = selectRef.value;
  const hadOptions = filteredOptions.value.length > 0;
  const highlighted = filteredOptions.value[select?.getOptionIndex() ?? -1];

  updateOptions();
  if (!select || (hadOptions && !highlighted)) return;

  // q-select changes its highlight one tick after it received the options
  await nextTick();
  await nextTick();

  const index = filteredOptions.value.findIndex(
    (o) => o[props.optionValue] === highlighted?.[props.optionValue],
  );
  // the user may have scrolled away from an unchanged highlight
  if (index !== -1 && index === select.getOptionIndex()) return;

  select.setOptionIndex(index);
  if (index === -1) {
    selectFirst(select);
  } else {
    select.scrollTo(index);
  }
}

const labelRef = ref<InstanceType<typeof BaseInputLabel> | null>(null);
const labelEl = computed(() => labelRef.value?.$el);
defineExpose({
  validate: () => selectRef.value?.validate(),
  focus: () => selectRef.value && focusInView(selectRef.value),
  filteredOptions,
  getOptionIndex: () => selectRef.value?.getOptionIndex(),
  setOptionIndex: (index: number) => selectRef.value?.setOptionIndex(index),
  updateInputValue: (value: string, noFilter?: boolean) =>
    selectRef.value?.updateInputValue(value, noFilter),
  hidePopup: () => selectRef.value?.hidePopup(),
  blur: () => selectRef.value?.blur(),
  $el: labelEl,
});

const { inputBgColor } = useInputBackground();

const rules = computed(() => {
  const r = props.rules || [];
  if (props.required) {
    r.unshift(
      (val: T) => !!val || t('base.validation.xIsRequired', { x: props.label }),
    );
  }
  return r;
});

const optionValueKey = props.optionValue as string;
const optionLabelKey = props.optionLabel as string;

const resolvedHint = computed<string | undefined>(() => {
  if (props.hint) return props.hint;
  if (props.required) return t('base.required');
  return props.hideBottomSpace ? undefined : '';
});

const inlineLabel = ref<string | undefined>(undefined);
</script>
