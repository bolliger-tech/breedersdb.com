import type { TFunc } from 'src/composables/useI18n';
import {
  LABEL_ID_DIGITS,
  labelIdUtilsByEntityType,
  type LabelledEntityType,
} from 'src/utils/labelIdUtils';

// plant label IDs have no letter prefix
const entityTypeByPrefix = Object.fromEntries(
  Object.entries(labelIdUtilsByEntityType)
    .filter(([entityType]) => entityType !== 'plant')
    .map(([entityType, utils]) => [utils.prefix, entityType]),
) as Record<string, LabelledEntityType>;

// The relation from an entity to the one below it in the breeding hierarchy
// (plant → plant group → cultivar → lot → crossing). Mother plants accept
// plant codes to search for them.
const childByEntityType: Partial<
  Record<
    LabelledEntityType,
    { entityType: LabelledEntityType; relation: string }
  >
> = {
  crossing: { entityType: 'lot', relation: 'lots' },
  lot: { entityType: 'cultivar', relation: 'cultivars' },
  cultivar: { entityType: 'plantGroup', relation: 'plant_groups' },
  plantGroup: { entityType: 'plant', relation: 'plants' },
  motherPlant: { entityType: 'plant', relation: 'plant' },
};

// A target accepts codes of its own entity and of anything below it.
function getAcceptedEntityTypes(
  target: LabelledEntityType,
): LabelledEntityType[] {
  const child = childByEntityType[target];
  return child
    ? [target, ...getAcceptedEntityTypes(child.entityType)]
    : [target];
}

const scannedLabelIdPattern = new RegExp(
  `^(#|${Object.values(labelIdUtilsByEntityType)
    .map((utils) => utils.prefix)
    .join('|')})?\\d{${LABEL_ID_DIGITS}}$`,
  'i',
);

// Tells if a scanned code is a printed label ID, e.g. not a URL QR code.
export function isScannedLabelId(code: string) {
  return scannedLabelIdPattern.test(code);
}

export function parseScannedCode(code: string, target: LabelledEntityType) {
  // plant label IDs are entered by the user and start with a digit or '#'
  const entityType =
    entityTypeByPrefix[code.charAt(0).toUpperCase()] ?? 'plant';

  return {
    entityType,
    accepted: getAcceptedEntityTypes(target).includes(entityType),
  };
}

export type LabelIdWhere =
  { label_id: { _eq: string } } | { [relation: string]: LabelIdWhere };

// Filters the target by the label ID of an accepted entity, e.g.
// { cultivars: { label_id: { _eq: labelId } } } for a cultivar code on lots.
export function makeLabelIdWhere(
  target: LabelledEntityType,
  scanned: LabelledEntityType,
  labelId: string,
): LabelIdWhere {
  if (scanned === target) return { label_id: { _eq: labelId } };

  const child = childByEntityType[target]!;
  return {
    [child.relation]: makeLabelIdWhere(child.entityType, scanned, labelId),
  };
}

export type PickerEntityType = 'plant' | 'plantGroup' | 'cultivar' | 'lot';

export type PickedLabelId = { entityType: PickerEntityType; labelId: string };
export type PickedEntity = PickedLabelId | { id: number } | null;

export function isPickedLabelId(picked: PickedEntity): picked is PickedLabelId {
  return !!picked && 'labelId' in picked;
}

// Filters the picker entity by the picked label ID or entity ID.
export function makePickedEntityWhere(
  picked: PickedEntity,
  picker: PickerEntityType,
) {
  return isPickedLabelId(picked)
    ? makeLabelIdWhere(picker, picked.entityType, picked.labelId)
    : { id: { _eq: picked?.id ?? 0 } };
}

const typedLabelIdPattern = new RegExp(
  `^(${Object.values(labelIdUtilsByEntityType)
    .map((utils) => utils.prefix)
    .join('|')})?\\d{1,${LABEL_ID_DIGITS}}$`,
  'i',
);
const pickerLabelIdPattern = new RegExp(`^\\d{1,${LABEL_ID_DIGITS - 1}}$`);

// Tells if typed text is a short label ID: a number without prefix and
// leading zeros.
export function isPickerLabelId(text: string) {
  return pickerLabelIdPattern.test(text);
}

// Resolves a label ID typed into a picker, or null if it isn't one. A
// keyboard scanner types the full code, so only a short number is taken as a
// label ID of shortLabelIdType: the picker entity's own type by default, or
// plant if the user switched to plant label IDs.
export function parseTypedLabelId(
  text: string,
  picker: PickerEntityType,
  shortLabelIdType: PickerEntityType = picker,
) {
  if (!typedLabelIdPattern.test(text)) return null;

  if (isPickerLabelId(text)) {
    const utils = labelIdUtilsByEntityType[shortLabelIdType];
    const zeroFilled = utils.zeroFill(text);
    return {
      entityType: shortLabelIdType,
      accepted: true,
      labelId:
        shortLabelIdType === 'plant' ? zeroFilled : utils.addPrefix(zeroFilled),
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
