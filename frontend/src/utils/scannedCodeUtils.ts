import type { TFunc } from 'src/composables/useI18n';
import {
  plantGroupLabelIdUtils,
  lotLabelIdUtils,
  cultivarLabelIdUtils,
  crossingLabelIdUtils,
  motherPlantLabelIdUtils,
  pollenLabelIdUtils,
  plantRowLabelIdUtils,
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

const entityTypeByPrefix: Record<string, ScannedEntityType> = {
  [plantGroupLabelIdUtils.prefix]: 'plantGroup',
  [lotLabelIdUtils.prefix]: 'lot',
  [cultivarLabelIdUtils.prefix]: 'cultivar',
  [crossingLabelIdUtils.prefix]: 'crossing',
  [motherPlantLabelIdUtils.prefix]: 'motherPlant',
  [pollenLabelIdUtils.prefix]: 'pollen',
  [plantRowLabelIdUtils.prefix]: 'plantRow',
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
