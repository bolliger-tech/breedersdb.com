import type { TFunc } from 'src/composables/useI18n';
import {
  plantGroupLabelIdUtils,
  lotLabelIdUtils,
  cultivarLabelIdUtils,
  crossingLabelIdUtils,
  motherPlantLabelIdUtils,
  pollenLabelIdUtils,
  plantRowLabelIdUtils,
  plantLabelIdUtils,
} from 'src/utils/labelIdUtils';

export type ScannedEntityType =
  | 'plant'
  | 'plantGroup'
  | 'lot'
  | 'cultivar'
  | 'crossing'
  | 'motherPlant'
  | 'pollen'
  | 'plantRow';

const labelIdUtilsByEntityType: Record<
  ScannedEntityType,
  typeof plantLabelIdUtils
> = {
  plant: plantLabelIdUtils,
  plantGroup: plantGroupLabelIdUtils,
  lot: lotLabelIdUtils,
  cultivar: cultivarLabelIdUtils,
  crossing: crossingLabelIdUtils,
  motherPlant: motherPlantLabelIdUtils,
  pollen: pollenLabelIdUtils,
  plantRow: plantRowLabelIdUtils,
};

// plant label IDs have no letter prefix
const entityTypeByPrefix = Object.fromEntries(
  Object.entries(labelIdUtilsByEntityType)
    .filter(([entityType]) => entityType !== 'plant')
    .map(([entityType, utils]) => [utils.prefix, entityType]),
) as Record<string, ScannedEntityType>;

// A target accepts codes of its own entity and of anything below it in the
// breeding hierarchy (plant → plant group → cultivar → lot). Mother plants
// accept plant codes to search for them.
const acceptedEntityTypes: Record<ScannedEntityType, ScannedEntityType[]> = {
  plant: ['plant'],
  plantGroup: ['plantGroup', 'plant'],
  cultivar: ['cultivar', 'plantGroup', 'plant'],
  lot: ['lot', 'cultivar', 'plantGroup', 'plant'],
  crossing: ['crossing'],
  motherPlant: ['motherPlant', 'plant'],
  pollen: ['pollen'],
  plantRow: ['plantRow'],
};

export function parseScannedCode(code: string, target: ScannedEntityType) {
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
  // plant codes without '#' are kept as typed. LabelIdUtils is
  // case-sensitive, so 'g...' would get a second prefix.
  const isPrefixed =
    scanned.entityType !== 'plant' || plantLabelIdUtils.isPrefixed(text);
  const labelId = isPrefixed
    ? labelIdUtilsByEntityType[scanned.entityType].zeroFill(text.toUpperCase())
    : text;
  return { ...scanned, labelId };
}

export function formatWrongLabelMessage(
  scanned: ScannedEntityType,
  target: ScannedEntityType,
  t: TFunc,
) {
  return t('entity.wrongLabel', {
    scanned: t(`base.entityName.${scanned}`, 1),
    target: t(`base.entityName.${target}`, 1),
  });
}
