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
        :error-message="codeError"
        :error="!!codeError"
        @change="onScannedCode"
      />
    </div>

    <BaseInputLabel
      v-else-if="inputMethod === 'label-id'"
      :label="t('entity.picker.labelId')"
    >
      <EntityLabelIdInput
        ref="inputRef"
        v-model="typedLabelId"
        :error-message="codeError"
        :hint="t('entity.picker.labelIdHint', { entity: entityName })"
        :prefix="labelIdPrefix"
        @keyup.enter="onTypedLabelIdInput"
      />
    </BaseInputLabel>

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
import type { QBtnToggleProps } from 'quasar';
import { useQuasar } from 'quasar';
import { computed, ref, watch } from 'vue';
import { toKebabCase } from 'src/utils/stringUtils';
import BaseInputLabel from 'src/components/Base/BaseInputLabel.vue';
import BaseQrScanner from 'src/components/Base/BaseQrScanner/BaseQrScanner.vue';
import EntityLabelIdInput from 'src/components/Entity/EntityLabelIdInput.vue';
import CultivarSelect from 'src/components/Cultivar/CultivarSelect.vue';
import LotSelect from 'src/components/Lot/LotSelect.vue';
import PlantGroupSelect from '../PlantGroup/PlantGroupSelect.vue';
import {
  parseScannedCode,
  parseTypedLabelId,
  formatWrongLabelMessage,
  type PickerEntityType,
  type ScannedEntityType,
} from 'src/utils/scannedCodeUtils';
import {
  plantGroupLabelIdUtils,
  cultivarLabelIdUtils,
  lotLabelIdUtils,
} from 'src/utils/labelIdUtils';

type InputMethod = 'qr-code' | 'label-id' | 'name';

export interface EntityPickerProps {
  entityType: PickerEntityType;
  error?: string | undefined;
}

const props = defineProps<EntityPickerProps>();

const emit = defineEmits<{
  input: [
    data: {
      plantLabelId: string | null;
      plantGroupLabelId: string | null;
      cultivarLabelId: string | null;
      lotLabelId: string | null;
      plantGroupId: number | null;
      cultivarId: number | null;
      lotId: number | null;
    },
  ];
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

const typedLabelId = ref<string | null>(null);
const acceptedLabelId = ref<{
  entityType: ScannedEntityType;
  value: string;
} | null>(null);
const entityId = ref<number | null>(null);

defineExpose({
  focus: () => inputRef.value?.focus(),
  emitInputs: () => {
    if (inputMethod.value === 'label-id') selectTypedLabelId();
    emitSelectedInput();
  },
});

function emitSelectedInput() {
  const isNameInput = inputMethod.value === 'name';
  const pickLabelId = (entityType: ScannedEntityType) =>
    !isNameInput && acceptedLabelId.value?.entityType === entityType
      ? acceptedLabelId.value.value
      : null;
  const pickEntityId = (entityType: PickerEntityType) =>
    isNameInput && props.entityType === entityType ? entityId.value : null;

  emit('input', {
    plantLabelId: pickLabelId('plant'),
    plantGroupLabelId: pickLabelId('plantGroup'),
    cultivarLabelId: pickLabelId('cultivar'),
    lotLabelId: pickLabelId('lot'),
    plantGroupId: pickEntityId('plantGroup'),
    cultivarId: pickEntityId('cultivar'),
    lotId: pickEntityId('lot'),
  });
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

// plant label IDs have no letter prefix
const labelIdPrefix = computed(
  () =>
    ({
      plant: undefined,
      plantGroup: plantGroupLabelIdUtils.prefix,
      cultivar: cultivarLabelIdUtils.prefix,
      lot: lotLabelIdUtils.prefix,
    })[props.entityType],
);

const entityName = computed(() => {
  switch (props.entityType) {
    case 'plant':
      return t('base.entityName.plant', 1);
    case 'plantGroup':
      return t('base.entityName.plantGroup', 1);
    case 'cultivar':
      return t('base.entityName.cultivar', 1);
    case 'lot':
      return t('base.entityName.lot', 1);
  }
  // @ts-expect-error don't move into switch so ts complains if we add a new entity type
  // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
  throw new Error(`Unknown entity type: ${props.entityType}`);
});

function onScannedCode(value: string) {
  if (!value) {
    return;
  }

  const { entityType, accepted } = parseScannedCode(value, props.entityType);
  // LabelIdUtils is case-sensitive, so 'g...' would get a second prefix
  const code = entityType === 'plant' ? value : value.toUpperCase();

  if (selectLabelId(entityType, accepted, code)) emitSelectedInput();
}

function onTypedLabelIdInput() {
  if (selectTypedLabelId()) emitSelectedInput();
}

function selectTypedLabelId() {
  const typed = parseTypedLabelId(typedLabelId.value ?? '', props.entityType);
  if (!typed) {
    wrongLabelError.value = t('entity.picker.labelIdInvalid');
    acceptedLabelId.value = null;
    return false;
  }
  return selectLabelId(typed.entityType, typed.accepted, typed.labelId);
}

function selectLabelId(
  entityType: ScannedEntityType,
  accepted: boolean,
  value: string,
) {
  if (!accepted) {
    wrongLabelError.value = formatWrongLabelMessage(
      entityType,
      props.entityType,
      t,
    );
    acceptedLabelId.value = null;
    return false;
  }

  wrongLabelError.value = null;
  acceptedLabelId.value = { entityType, value };
  return true;
}
</script>
