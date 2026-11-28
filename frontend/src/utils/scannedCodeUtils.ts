import type { TFunc } from 'src/composables/useI18n';
import {
  labelIdUtilsByEntityType,
  type LabelledEntityType,
} from 'src/utils/labelIdUtils';

// plant label IDs have no letter prefix
const entityTypeByPrefix = Object.fromEntries(
  Object.entries(labelIdUtilsByEntityType)
    .filter(([entityType]) => entityType !== 'plant')
    .map(([entityType, utils]) => [utils.prefix, entityType]),
) as Record<string, LabelledEntityType>;

// A target accepts codes of its own entity and of anything below it in the
// breeding hierarchy (plant → plant group → cultivar → lot). Mother plants
// accept plant codes to search for them.
const acceptedEntityTypes: Record<LabelledEntityType, LabelledEntityType[]> = {
  plant: ['plant'],
  plantGroup: ['plantGroup', 'plant'],
  cultivar: ['cultivar', 'plantGroup', 'plant'],
  lot: ['lot', 'cultivar', 'plantGroup', 'plant'],
  crossing: ['crossing'],
  motherPlant: ['motherPlant', 'plant'],
  pollen: ['pollen'],
  plantRow: ['plantRow'],
};

export function parseScannedCode(code: string, target: LabelledEntityType) {
  // plant label IDs are entered by the user and start with a digit or '#'
  const entityType =
    entityTypeByPrefix[code.charAt(0).toUpperCase()] ?? 'plant';

  return {
    entityType,
    accepted: acceptedEntityTypes[target].includes(entityType),
  };
}

export type PickerEntityType = 'plant' | 'plantGroup' | 'cultivar' | 'lot';

const typedLabelIdPattern = new RegExp(
  `^(${Object.values(labelIdUtilsByEntityType)
    .map((utils) => utils.prefix)
    .join('|')})?\\d{1,8}$`,
  'i',
);

// Resolves a label ID typed into a picker, or null if it isn't one. A
// keyboard scanner types the full code, so only a short number is taken as
// the picker entity's own label ID, typed without prefix and leading zeros.
export function parseTypedLabelId(text: string, picker: PickerEntityType) {
  if (!typedLabelIdPattern.test(text)) return null;

  if (/^\d{1,7}$/.test(text)) {
    const utils = labelIdUtilsByEntityType[picker];
    const zeroFilled = utils.zeroFill(text);
    return {
      entityType: picker,
      accepted: true,
      labelId: picker === 'plant' ? zeroFilled : utils.addPrefix(zeroFilled),
    };
  }

  const scanned = parseScannedCode(text, picker);
  // LabelIdUtils is case-sensitive, so 'g...' would get a second prefix
  const labelId = labelIdUtilsByEntityType[scanned.entityType].zeroFill(
    text.toUpperCase(),
  );
  return { ...scanned, labelId };
}

export function formatWrongLabelMessage(
  scanned: LabelledEntityType,
  target: LabelledEntityType,
  t: TFunc,
) {
  return t('entity.wrongLabel', {
    scanned: t(`base.entityName.${scanned}`, 1),
    target: t(`base.entityName.${target}`, 1),
  });
}

export function formatLabelIdNotFoundMessage(
  entityType: PickerEntityType,
  labelId: string,
  t: TFunc,
) {
  const namespace = {
    plant: 'plants',
    plantGroup: 'plantGroups',
    cultivar: 'cultivars',
    lot: 'lots',
  } as const;
  return t(`${namespace[entityType]}.errors.labelIdNotFound`, { labelId });
}
