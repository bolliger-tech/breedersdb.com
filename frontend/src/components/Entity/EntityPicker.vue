<template>
  <div>
    <BaseInputLabel
      :label="t('entity.picker.inputMethod', { entity: entityName })"
      class="q-mb-md"
    >
      <q-btn-toggle
        v-model="inputMethod"
        :options="options"
        size="sm"
        toggle-color="primary"
        stack
      />
    </BaseInputLabel>

    <div v-if="inputMethod === 'qr-code'" class="q-py-sm">
      <BaseQrScanner
        ref="inputRef"
        :error-message="scannerError"
        :error="!!scannerError"
        @change="onScannedCode"
      />
    </div>

    <template v-else-if="inputMethod === 'label-id'">
      <template v-if="allowPlantLabelId">
        <BaseInputLabel :label="t('entity.picker.labelType')">
          <q-btn-toggle
            v-model="shortLabelIdType"
            :options="shortLabelIdTypeOptions"
            size="sm"
            toggle-color="primary"
          />
        </BaseInputLabel>
      </template>

      <BaseInputLabel :label="t('entity.picker.labelId')">
        <EntityLabelIdInput
          ref="inputRef"
          v-model="typedLabelId"
          :error-message="codeError"
          :hint="
            t('entity.picker.labelIdHint', { entity: shortLabelIdTypeName })
          "
          :prefix="labelIdPrefix"
          @keyup.enter="onTypedLabelIdInput"
        />
      </BaseInputLabel>
    </template>

    <PlantGroupSelect
      v-else-if="inputMethod === 'name' && entityType === 'plantGroup'"
      ref="inputRef"
      v-model="entityId"
      :label="t('entity.picker.plantGroupSelect')"
      required
      @update:model-value="emitSelectedInput"
    />

    <CultivarSelect
      v-else-if="inputMethod === 'name' && entityType === 'cultivar'"
      ref="inputRef"
      v-model="entityId"
      required
      request-policy="cache-first"
      :label="t('entity.picker.cultivarName')"
      @update:model-value="emitSelectedInput"
    />

    <LotSelect
      v-else-if="inputMethod === 'name' && entityType === 'lot'"
      ref="inputRef"
      v-model="entityId"
      options="no_varieties"
      required
      request-policy="cache-first"
      :label="t('entity.picker.lotName')"
      @update:model-value="emitSelectedInput"
    />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'src/composables/useI18n';
import type { CombinedError } from '@urql/core';
import type { QBtnToggleProps } from 'quasar';
import { useQuasar } from 'quasar';
import { computed, ref, watch } from 'vue';
import { toKebabCase, uppercaseFirstLetter } from 'src/utils/stringUtils';
import BaseInputLabel from 'src/components/Base/BaseInputLabel.vue';
import BaseQrScanner from 'src/components/Base/BaseQrScanner/BaseQrScanner.vue';
import EntityLabelIdInput from 'src/components/Entity/EntityLabelIdInput.vue';
import CultivarSelect from 'src/components/Cultivar/CultivarSelect.vue';
import LotSelect from 'src/components/Lot/LotSelect.vue';
import PlantGroupSelect from '../PlantGroup/PlantGroupSelect.vue';
import {
  isPickerLabelId,
  isScannedLabelId,
  parseScannedCode,
  parseTypedLabelId,
  formatWrongLabelMessage,
  type PickerEntityType,
  type PickedEntity,
  type PickedLabelId,
} from 'src/utils/scannedCodeUtils';
import {
  labelIdUtilsByEntityType,
  type LabelledEntityType,
} from 'src/utils/labelIdUtils';
import { isOfflineError } from 'src/utils/graphqlErrorUtils';

type InputMethod = 'qr-code' | 'label-id' | 'name';

export interface EntityPickerProps {
  entityType: PickerEntityType;
  error?: string | undefined;
  fetchError?: CombinedError | undefined;
  allowPlantLabelId?: boolean;
}

const props = defineProps<EntityPickerProps>();

const emit = defineEmits<{
  input: [data: PickedEntity];
}>();

/* eslint-disable @typescript-eslint/no-duplicate-type-constituents */
type InputComponent = InstanceType<
  | typeof BaseQrScanner
  | typeof EntityLabelIdInput
  | typeof CultivarSelect
  | typeof LotSelect
>;
/* eslint-enable @typescript-eslint/no-duplicate-type-constituents */

const inputRef = ref<InputComponent | null>(null);

const wrongLabelError = ref<string | null>(null);
const codeError = computed(() => wrongLabelError.value ?? props.error);
// the picker shows fetch errors below the scanner, which is out of view on
// phones, so the scanner shows the offline case itself
const scannerError = computed(() => {
  if (wrongLabelError.value) return wrongLabelError.value;
  if (props.fetchError && isOfflineError(props.fetchError))
    return `${t('base.networkError.title')}. ${t('base.networkError.message')}`;
  return props.error;
});

const typedLabelId = ref<string | null>(null);
watch(typedLabelId, () => (wrongLabelError.value = null));
// a picker only accepts codes of its own entity or of picker entities below it
const acceptedLabelId = ref<PickedLabelId | null>(null);
const entityId = ref<number | null>(null);

defineExpose({
  focus: () => inputRef.value?.focus(),
  emitInputs: () => {
    if (inputMethod.value === 'label-id') selectTypedLabelId();
    emitSelectedInput();
  },
});

function emitSelectedInput() {
  if (inputMethod.value !== 'name') {
    emit('input', acceptedLabelId.value);
    return;
  }

  emit('input', entityId.value ? { id: entityId.value } : null);
}

const localStorageKey = computed(
  () => `breedersdb-${toKebabCase(props.entityType)}-selector-input-method`,
);
const { localStorage } = useQuasar();
const inputMethod = ref<InputMethod>(
  localStorage.getItem<InputMethod>(localStorageKey.value) ?? 'qr-code',
);
watch(inputMethod, (v) => {
  localStorage.set(localStorageKey.value, v);
  wrongLabelError.value = null;
  acceptedLabelId.value = null;
  // the entity picked with the previous input method is no longer shown
  emitSelectedInput();
});

const shortLabelIdTypeStorageKey = computed(
  () => `breedersdb-${toKebabCase(props.entityType)}-selector-short-label-id`,
);
const shortLabelIdType = ref<PickerEntityType>(
  props.allowPlantLabelId
    ? (localStorage.getItem<PickerEntityType>(
        shortLabelIdTypeStorageKey.value,
      ) ?? props.entityType)
    : props.entityType,
);
watch(shortLabelIdType, (v) => {
  localStorage.set(shortLabelIdTypeStorageKey.value, v);
  // the typed number now means another label ID
  onTypedLabelIdInput();
});

const inputMethodIsValid = computed(
  () =>
    inputMethod.value === 'qr-code' ||
    inputMethod.value === 'label-id' ||
    (inputMethod.value === 'name' && props.entityType !== 'plant'),
);
watch(
  [() => props.entityType, inputMethod],
  () => inputMethodIsValid.value || (inputMethod.value = 'qr-code'),
  { immediate: true },
);

const { t } = useI18n();

const nameIcon = {
  plantGroup: 'tree-group',
  cultivar: 'cultivar',
  lot: 'lot',
};

const options = computed(() => {
  const options: {
    value: InputMethod;
    label: NonNullable<QBtnToggleProps['options'][0]['label']>;
    icon: NonNullable<QBtnToggleProps['options'][0]['icon']>;
  }[] = [
    {
      value: 'qr-code',
      label: t('entity.picker.scanQrCode'),
      icon: 'qr_code_scanner',
    },
    {
      value: 'label-id',
      label: t('entity.picker.labelId'),
      icon: 'pin',
    },
  ];

  if (props.entityType === 'plant') return options;

  options.push({
    value: 'name',
    label: t('entity.picker.name'),
    icon: 'svguse:/icons/sprite.svg#' + nameIcon[props.entityType],
  });

  return options;
});

const shortLabelIdTypeOptions = computed(() =>
  [props.entityType, 'plant' as const].map((type) => ({
    value: type,
    label: uppercaseFirstLetter(t(`base.entityName.${type}`, 1)),
  })),
);

// plant label IDs have no letter prefix ('#' marks eliminated plants). Other
// text, e.g. 8 digits of a plant label, isn't a short label ID, so the prefix
// must not suggest it is.
const labelIdPrefix = computed(() =>
  shortLabelIdType.value === 'plant' ||
  (typedLabelId.value && !isPickerLabelId(typedLabelId.value))
    ? undefined
    : labelIdUtilsByEntityType[shortLabelIdType.value].prefix,
);

const entityName = computed(() => t(`base.entityName.${props.entityType}`, 1));
const shortLabelIdTypeName = computed(() =>
  t(`base.entityName.${shortLabelIdType.value}`, 1),
);

// The scanner reports a code on every frame while it is in view. Failed
// lookups aren't cached, so offline every frame would send a request. Look a
// code up once while it stays in view; showing it again after a pause
// retries, e.g. once back online.
const SAME_CODE_PAUSE_MS = 1000;
let lastScan = { code: '', time: 0 };

function onScannedCode(value: string) {
  if (!value) {
    return;
  }

  const now = Date.now();
  const isSameScan =
    value === lastScan.code && now - lastScan.time < SAME_CODE_PAUSE_MS;
  lastScan = { code: value, time: now };
  if (isSameScan) {
    return;
  }

  if (isScannedLabelId(value)) {
    const { entityType, accepted } = parseScannedCode(value, props.entityType);
    // show the code as printed in the not found message
    selectLabelId(entityType, accepted, value.toUpperCase());
  } else {
    wrongLabelError.value = t('entity.notALabel');
    acceptedLabelId.value = null;
  }

  // a rejected code must also clear the entity a previous code selected
  emitSelectedInput();
}

function onTypedLabelIdInput() {
  selectTypedLabelId();
  emitSelectedInput();
}

function selectTypedLabelId() {
  // an empty input is reported by the input's required rule, not as invalid
  if (!typedLabelId.value) {
    wrongLabelError.value = null;
    acceptedLabelId.value = null;
    return;
  }

  const typed = parseTypedLabelId(
    typedLabelId.value,
    props.entityType,
    shortLabelIdType.value,
  );
  if (!typed) {
    wrongLabelError.value = t('entity.picker.labelIdInvalid');
    acceptedLabelId.value = null;
    return;
  }
  selectLabelId(typed.entityType, typed.accepted, typed.labelId);
}

function selectLabelId(
  entityType: LabelledEntityType,
  accepted: boolean,
  labelId: string,
) {
  if (!accepted) {
    wrongLabelError.value = formatWrongLabelMessage(
      entityType,
      props.entityType,
      t,
    );
    acceptedLabelId.value = null;
    return;
  }

  wrongLabelError.value = null;
  acceptedLabelId.value = {
    entityType: entityType as PickerEntityType,
    labelId,
  };
}
</script>
