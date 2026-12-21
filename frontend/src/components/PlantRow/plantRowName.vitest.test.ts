import { describe, expect, it } from 'vitest';
import { makePlantRowName } from './plantRowName';

describe('makePlantRowName', () => {
  it('should put the orchard before the row', () => {
    expect(
      makePlantRowName({ name: 'Row_1', orchard: { name: 'Orchard_1' } }),
    ).toBe('Orchard_1 > Row_1');
  });
});
