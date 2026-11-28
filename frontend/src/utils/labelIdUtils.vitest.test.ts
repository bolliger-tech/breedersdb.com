import { describe, it, expect } from 'vitest';
import { lotLabelIdUtils, motherPlantLabelIdUtils } from './labelIdUtils';

describe('parseSearchTerm', () => {
  it.each([
    ['42', 'L00000042'],
    ['L42', 'L00000042'],
    ['l42', 'L00000042'],
    ['00000042', 'L00000042'],
    ['L00000042', 'L00000042'],
  ])('reads %s as the label ID %s', (searchTerm, labelId) => {
    expect(lotLabelIdUtils.parseSearchTerm(searchTerm)).toBe(labelId);
  });

  it.each(['', 'L', 'Lot 42', '42a', 'C42', '#42', ' 42'])(
    'reads %s as no label ID',
    (searchTerm) => {
      expect(lotLabelIdUtils.parseSearchTerm(searchTerm)).toBeNull();
    },
  );

  it('uses the prefix of the entity', () => {
    expect(motherPlantLabelIdUtils.parseSearchTerm('9')).toBe('M00000009');
  });
});
