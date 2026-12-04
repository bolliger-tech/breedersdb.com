import { describe, it, expect } from 'vitest';
import {
  isPickerLabelId,
  isScannedLabelId,
  parseScannedCode,
  parseTypedLabelId,
  formatWrongLabelMessage,
  makeLabelIdWhere,
} from './scannedCodeUtils';
import type { TFunc } from 'src/composables/useI18n';

describe('isScannedLabelId', () => {
  it.each([
    '00012345',
    '#00012345',
    'G00000123',
    'l00000042',
    'C00000815',
    'X00000017',
    'M00000009',
    'P00000031',
    'R00000204',
  ])('accepts %s', (code) => {
    expect(isScannedLabelId(code)).toBe(true);
  });

  it.each([
    'https://example.com',
    '',
    '1234567',
    '123456789',
    'G0000012',
    'G000001234',
    'Z00000123',
    '#G00000123',
    'G#00000123',
    ' 00012345',
  ])('rejects %j', (code) => {
    expect(isScannedLabelId(code)).toBe(false);
  });
});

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
      crossing: ['crossing', 'lot', 'cultivar', 'plantGroup', 'plant'],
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

describe('isPickerLabelId', () => {
  it.each(['1', '42', '1234567'])('accepts %s', (text) => {
    expect(isPickerLabelId(text)).toBe(true);
  });

  it.each(['', '12345678', '#42', 'L42', 'L00000042', '4a'])(
    'rejects %s',
    (text) => {
      expect(isPickerLabelId(text)).toBe(false);
    },
  );
});

describe('parseTypedLabelId', () => {
  describe('digits only, fewer than 8: label ID of the picker entity', () => {
    it.each([
      ['42', 'plant', '00000042'],
      ['42', 'plantGroup', 'G00000042'],
      ['42', 'cultivar', 'C00000042'],
      ['42', 'lot', 'L00000042'],
      ['1234567', 'lot', 'L01234567'],
    ] as const)('%s in the %s picker is %s', (text, picker, labelId) => {
      expect(parseTypedLabelId(text, picker, picker)).toEqual({
        entityType: picker,
        accepted: true,
        labelId,
      });
    });
  });

  describe('digits only, fewer than 8, short label IDs read as plant', () => {
    it.each([
      ['42', 'plantGroup', '00000042'],
      ['1234567', 'cultivar', '01234567'],
    ] as const)('%s in the %s picker is %s', (text, picker, labelId) => {
      expect(parseTypedLabelId(text, picker, 'plant')).toEqual({
        entityType: 'plant',
        accepted: true,
        labelId,
      });
    });
  });

  describe('digits only, exactly 8: plant label ID', () => {
    it.each(['plant', 'plantGroup', 'cultivar', 'lot'] as const)(
      'in the %s picker',
      (picker) => {
        expect(parseTypedLabelId('00012345', picker, picker)).toEqual({
          entityType: 'plant',
          accepted: true,
          labelId: '00012345',
        });
      },
    );
  });

  describe('#: zero-filled eliminated plant label ID', () => {
    it.each(['plant', 'plantGroup', 'cultivar', 'lot'] as const)(
      'in the %s picker',
      (picker) => {
        expect(parseTypedLabelId('#123', picker, picker)).toEqual({
          entityType: 'plant',
          accepted: true,
          labelId: '#00000123',
        });
        expect(parseTypedLabelId('#00012345', picker, picker)).toEqual({
          entityType: 'plant',
          accepted: true,
          labelId: '#00012345',
        });
      },
    );
  });

  describe('letter prefix: zero-filled code, accepted as if scanned', () => {
    const codes = {
      plantGroup: ['g7', 'G00000007'],
      cultivar: ['c7', 'C00000007'],
      lot: ['L00000007', 'L00000007'],
      crossing: ['x7', 'X00000007'],
      motherPlant: ['M7', 'M00000007'],
      pollen: ['p7', 'P00000007'],
      plantRow: ['r7', 'R00000007'],
    } as const;

    const accepted = {
      plant: [],
      plantGroup: ['plantGroup'],
      cultivar: ['cultivar', 'plantGroup'],
      lot: ['lot', 'cultivar', 'plantGroup'],
    } as const;

    const cells = Object.entries(accepted).flatMap(([picker, types]) =>
      Object.entries(codes).map(
        ([entityType, [text, labelId]]) =>
          [
            picker as keyof typeof accepted,
            text,
            entityType,
            labelId,
            (types as readonly string[]).includes(entityType),
          ] as const,
      ),
    );

    it.each(cells)(
      '%s picker, %s is a %s code %s, accepted=%s',
      (picker, text, entityType, labelId, isAccepted) => {
        expect(parseTypedLabelId(text, picker, picker)).toEqual({
          entityType,
          accepted: isAccepted,
          labelId,
        });
      },
    );
  });

  describe('invalid input: null', () => {
    it.each([
      'abc',
      '',
      '123456789',
      '#',
      '#123456789',
      'G',
      'g123456789',
      'Z7',
      'GG7',
      'G#7',
      '7G',
      'G 7',
      ' 7',
    ])('%j', (text) => {
      expect(parseTypedLabelId(text, 'lot', 'lot')).toBeNull();
    });
  });

  describe('boundaries of valid input', () => {
    it.each([
      ['7', 'lot', 'L00000007'],
      ['#7', 'plant', '#00000007'],
      ['#12345678', 'plant', '#12345678'],
      ['G7', 'plantGroup', 'G00000007'],
      ['g12345678', 'plantGroup', 'G12345678'],
    ] as const)('%s is a %s code %s', (text, entityType, labelId) => {
      expect(parseTypedLabelId(text, 'lot', 'lot')).toEqual({
        entityType,
        accepted: true,
        labelId,
      });
    });
  });
});

describe('makeLabelIdWhere', () => {
  const filter = { label_id: { _eq: 'X' } };

  it.each([
    ['lot', 'lot', filter],
    ['lot', 'cultivar', { cultivars: filter }],
    ['lot', 'plantGroup', { cultivars: { plant_groups: filter } }],
    ['lot', 'plant', { cultivars: { plant_groups: { plants: filter } } }],
    ['cultivar', 'plant', { plant_groups: { plants: filter } }],
    ['plantGroup', 'plant', { plants: filter }],
    ['motherPlant', 'plant', { plant: filter }],
    ['crossing', 'crossing', filter],
    ['crossing', 'lot', { lots: filter }],
    [
      'crossing',
      'plant',
      { lots: { cultivars: { plant_groups: { plants: filter } } } },
    ],
  ] as const)('filters %s by a %s label ID', (target, scanned, where) => {
    expect(makeLabelIdWhere(target, scanned, 'X')).toEqual(where);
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
