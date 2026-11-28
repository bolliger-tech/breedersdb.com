import { describe, it, expect } from 'vitest';
import { parseScannedCode, formatWrongLabelMessage } from './scannedCodeUtils';
import type { TFunc } from 'src/composables/useI18n';

describe('parseScannedCode', () => {
  describe('entity type of the code', () => {
    it.each([
      ['G00000123', 'plantGroup'],
      ['L00000042', 'lot'],
      ['C00000815', 'cultivar'],
      ['X00000017', 'crossing'],
      ['M00000009', 'motherPlant'],
      ['P00000031', 'pollen'],
      ['R00000204', 'plantRow'],
      ['g00000123', 'plantGroup'],
      ['l00000042', 'lot'],
      ['c00000815', 'cultivar'],
      ['x00000017', 'crossing'],
      ['m00000009', 'motherPlant'],
      ['p00000031', 'pollen'],
      ['r00000204', 'plantRow'],
      ['00012345', 'plant'],
      ['#00012345', 'plant'],
    ] as const)('maps %s to %s', (code, entityType) => {
      expect(parseScannedCode(code, 'plant').entityType).toBe(entityType);
    });
  });

  describe('accepted by target', () => {
    const codes = {
      plant: '00012345',
      plantGroup: 'G00000123',
      lot: 'L00000042',
      cultivar: 'C00000815',
      crossing: 'X00000017',
      motherPlant: 'M00000009',
      pollen: 'P00000031',
      plantRow: 'R00000204',
    } as const;

    // the accept table from the spec
    const accepted = {
      plant: ['plant'],
      plantGroup: ['plantGroup', 'plant'],
      cultivar: ['cultivar', 'plantGroup', 'plant'],
      lot: ['lot', 'cultivar', 'plantGroup', 'plant'],
      crossing: ['crossing'],
      motherPlant: ['motherPlant', 'plant'],
      pollen: ['pollen'],
      plantRow: ['plantRow'],
    } as const;

    const cells = Object.entries(accepted).flatMap(([target, types]) =>
      Object.entries(codes).map(
        ([entityType, code]) =>
          [
            target as keyof typeof accepted,
            entityType,
            code,
            (types as readonly string[]).includes(entityType),
          ] as const,
      ),
    );

    it.each(cells)(
      'target %s, code of %s (%s): accepted=%s',
      (target, entityType, code, isAccepted) => {
        expect(parseScannedCode(code, target)).toEqual({
          entityType,
          accepted: isAccepted,
        });
      },
    );
  });
});

describe('formatWrongLabelMessage', () => {
  const t = ((key: string, params?: Record<string, string> | number) =>
    typeof params === 'object'
      ? `${key}:${JSON.stringify(params)}`
      : key) as unknown as TFunc;

  it('names the scanned and the target entity type', () => {
    expect(formatWrongLabelMessage('crossing', 'lot', t)).toBe(
      'entity.wrongLabel:{"scanned":"base.entityName.crossing","target":"base.entityName.lot"}',
    );
  });
});
