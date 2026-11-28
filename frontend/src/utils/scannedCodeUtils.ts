import type { TFunc } from 'src/composables/useI18n';

export type ScannedEntityType =
  | 'plant'
  | 'plantGroup'
  | 'lot'
  | 'cultivar'
  | 'crossing'
  | 'motherPlant'
  | 'pollen'
  | 'plantRow';

// Prefixes must never change, as printed labels can't be recalled (ADR 0003).
const entityTypeByPrefix: Record<string, ScannedEntityType> = {
  G: 'plantGroup',
  L: 'lot',
  C: 'cultivar',
  X: 'crossing',
  M: 'motherPlant',
  P: 'pollen',
  R: 'plantRow',
};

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
