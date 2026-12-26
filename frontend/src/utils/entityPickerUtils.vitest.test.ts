import { describe, expect, it } from 'vitest';
import { getEntityPickerInputMethodStorageKey } from './entityPickerUtils';

describe('getEntityPickerInputMethodStorageKey', () => {
  // users lose their selected input method if a key changes
  it.each([
    ['plant', 'breedersdb-plant-selector-input-method'],
    ['plantGroup', 'breedersdb-plant-group-selector-input-method'],
    ['lot', 'breedersdb-lot-selector-input-method'],
    ['cultivar', 'breedersdb-cultivar-selector-input-method'],
  ] as const)('keeps the key of %s', (entityType, key) => {
    expect(getEntityPickerInputMethodStorageKey(entityType)).toBe(key);
  });
});
