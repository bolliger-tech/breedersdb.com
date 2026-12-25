import { describe, expect, it } from 'vitest';
import { i18n } from 'src/boot/i18n';
import type { DFunc, NFunc, TFunc } from 'src/composables/useI18n';
import { AttributionAggregation } from './attributionAggregationTypes';
import type { AnalyzeCachedAttributionsFields } from './filterToQuery';
import { formatAggregatedValue } from './formatAggregatedValue';

// Dates are formatted in the time zone of the user.
process.env.TZ = 'Europe/Zurich';

const { Count, Min, Max, Mean, Median, StdDev } = AttributionAggregation;
const { d, n, t } = i18n.global as unknown as {
  d: DFunc;
  n: NFunc;
  t: TFunc;
};

const valueColumns = {
  INTEGER: 'integer_value',
  RATING: 'integer_value',
  FLOAT: 'float_value',
  DATE: 'date_value',
} as const;

const NA = null;

function aggregate(
  dataType: keyof typeof valueColumns,
  values: (number | string | typeof NA)[],
  aggregation: AttributionAggregation,
) {
  const attributions = values.map(
    (value) =>
      ({
        data_type: dataType,
        integer_value: null,
        float_value: null,
        text_value: null,
        boolean_value: null,
        date_value: null,
        not_attributable: value === NA,
        [valueColumns[dataType]]: value,
      }) as AnalyzeCachedAttributionsFields,
  );
  return formatAggregatedValue({ attributions, aggregation, d, n, t });
}

describe('formatAggregatedValue', () => {
  it.each([
    [Count, '4'],
    [Min, '2'],
    [Max, '10'],
    [Mean, '5.5'],
    [Median, '5'],
    [StdDev, '2.958'],
  ])('aggregates integers and ratings: %s', (aggregation, expected) => {
    // unsorted, and 10 sorts before 2 as text
    const values = [10, 4, 2, 6];

    expect(aggregate('INTEGER', values, aggregation)).toBe(expected);
    expect(aggregate('RATING', values, aggregation)).toBe(expected);
  });

  it.each([
    [Count, '3'],
    [Min, '-0.3'],
    [Max, '0.9'],
    [Mean, '0.2'],
    [Median, '0'],
    [StdDev, '0.51'],
  ])('aggregates decimals: %s', (aggregation, expected) => {
    expect(aggregate('FLOAT', [0.9, -0.3, 0], aggregation)).toBe(expected);
  });

  it.each([
    [Count, '3'],
    [Min, '01/01/2025'],
    [Max, '01/31/2025'],
    [Mean, '01/12/2025'],
    [Median, '01/04/2025'],
    [StdDev, '13.5 days'],
  ])('aggregates dates: %s', (aggregation, expected) => {
    const values = ['2025-01-31', '2025-01-01', '2025-01-04'];

    expect(aggregate('DATE', values, aggregation)).toBe(expected);
  });

  it('uses the middle between two dates as their median', () => {
    expect(aggregate('DATE', ['2025-01-31', '2025-01-01'], Median)).toBe(
      '01/16/2025',
    );
  });

  it.each([
    [Count, '1'],
    [Min, '7'],
    [Max, '7'],
    [Mean, '7'],
    [Median, '7'],
    [StdDev, '0'],
  ])('aggregates a single value: %s', (aggregation, expected) => {
    expect(aggregate('INTEGER', [7], aggregation)).toBe(expected);
  });

  it.each([
    ['0 seconds', ['2025-01-01', '2025-01-01']],
    // one other date in 1000 is a SD of 0.0316 days
    ['45.5 minutes', ['2025-01-02', ...Array<string>(999).fill('2025-01-01')]],
    ['12 hours', ['2025-01-01', '2025-01-02']],
    ['1 day', ['2025-01-01', '2025-01-03']],
  ])('shows the SD of dates as a timespan: %s', (expected, values) => {
    expect(aggregate('DATE', values, StdDev)).toBe(expected);
  });

  it.each([
    [Count, '2'],
    [Min, '4'],
    [Max, '4'],
    [Mean, '4'],
    [Median, '4'],
    [StdDev, '0'],
  ])('counts NA, but ignores it otherwise: %s', (aggregation, expected) => {
    expect(aggregate('INTEGER', [4, NA], aggregation)).toBe(expected);
  });

  it.each([Mean, Median, StdDev])(
    'is empty if all values are NA: %s',
    (aggregation) => {
      expect(aggregate('INTEGER', [NA, NA], aggregation)).toBe('');
      expect(aggregate('FLOAT', [NA, NA], aggregation)).toBe('');
      expect(aggregate('DATE', [NA, NA], aggregation)).toBe('');
    },
  );

  it.each([Min, Max])(
    'is empty if all values of a number are NA: %s',
    (aggregation) => {
      expect(aggregate('INTEGER', [NA, NA], aggregation)).toBe('');
      expect(aggregate('FLOAT', [NA, NA], aggregation)).toBe('');
    },
  );
});
