import { describe, it, expect } from 'vitest';
import { cardinalityToLabel, formatAttributionValue } from './attributeUtils';
import type { DFunc, NFunc, TFunc } from 'src/composables/useI18n';

describe('cardinalityToLabel', () => {
  const t = (key: string) => key;

  it.each([
    ['REPEATABLE', 'attributes.cardinalities.repeatable'],
    ['UNIQUE_BLOCK', 'attributes.cardinalities.uniqueBlock'],
    ['UNIQUE_REPLACE', 'attributes.cardinalities.uniqueReplace'],
  ] as const)('labels %s', (cardinality, key) => {
    expect(cardinalityToLabel(cardinality, t)).toBe(key);
  });
});

describe('formatAttributionValue', () => {
  const d = ((value: string) => `d:${value}`) as unknown as DFunc;
  const n = ((value: number) => `n:${value}`) as unknown as NFunc;
  const t = ((key: string) => key) as unknown as TFunc;
  const empty = {
    integer_value: null,
    float_value: null,
    text_value: null,
    boolean_value: null,
    date_value: null,
    not_attributable: false,
  };

  it('formats the value of the attribution data type', () => {
    expect(
      formatAttributionValue({
        attribution: { ...empty, data_type: 'INTEGER', integer_value: 3 },
        d,
        n,
        t,
      }),
    ).toBe('n:3');
    expect(
      formatAttributionValue({
        attribution: { ...empty, data_type: 'DATE', date_value: '2026-01-02' },
        d,
        n,
        t,
      }),
    ).toBe('d:2026-01-02');
    expect(
      formatAttributionValue({
        attribution: { ...empty, data_type: 'BOOLEAN', boolean_value: false },
        d,
        n,
        t,
      }),
    ).toBe('✕');
  });

  it('returns an empty string for photos', () => {
    expect(
      formatAttributionValue({
        attribution: { ...empty, data_type: 'PHOTO', text_value: 'a.jpg' },
        d,
        n,
        t,
      }),
    ).toBe('');
  });

  it.each(['INTEGER', 'PHOTO'] as const)(
    'shows a not attributable %s value as NA',
    (data_type) => {
      expect(
        formatAttributionValue({
          attribution: { ...empty, data_type, not_attributable: true },
          d,
          n,
          t,
        }),
      ).toBe('attributions.notAttributable.short');
    },
  );
});
