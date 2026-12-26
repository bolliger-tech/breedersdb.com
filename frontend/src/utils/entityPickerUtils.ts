import { toKebabCase } from 'src/utils/stringUtils';
import type { PickerEntityType } from 'src/utils/scannedCodeUtils';

export function getEntityPickerInputMethodStorageKey(
  entityType: PickerEntityType,
) {
  return `breedersdb-${toKebabCase(entityType)}-selector-input-method`;
}
