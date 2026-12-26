import type { DFunc, NFunc, TFunc } from 'src/composables/useI18n';
import {
  dataTypeToColumnTypes,
  formatResultColumnValue,
  isFileColumnType,
} from 'src/utils/attributeUtils';
import { ColumnTypes } from 'src/utils/columnTypes';
import { AttributionAggregation } from './attributionAggregationTypes';
import type { AnalyzeCachedAttributionsFields } from './filterToQuery';

export function formatAggregatedValue({
  attributions,
  aggregation,
  d,
  n,
  t,
}: {
  attributions: AnalyzeCachedAttributionsFields[];
  aggregation: AttributionAggregation;
  d: DFunc;
  n: NFunc;
  t: TFunc;
}) {
  if (!attributions[0]) {
    return '';
  }

  const type = dataTypeToColumnTypes(attributions[0].data_type);

  if (isFileColumnType(type)) {
    // this should never happen
    throw new Error(`${type} type not supported for aggregation`);
  }

  switch (aggregation) {
    case AttributionAggregation.Count:
      return formatResultColumnValue({
        value: attributions.length,
        type,
        d,
        n,
      });
    case AttributionAggregation.Min:
      return formatResultColumnValue({
        value: getMin(attributions, type),
        type,
        d,
        n,
      });
    case AttributionAggregation.Max:
      return formatResultColumnValue({
        value: getMax(attributions, type),
        type,
        d,
        n,
      });
    case AttributionAggregation.Mean:
      return formatResultColumnValue({
        value: getMean(attributions, type),
        type:
          type === ColumnTypes.Integer || type === ColumnTypes.Rating
            ? ColumnTypes.Float
            : type,
        d,
        n,
      });
    case AttributionAggregation.Median:
      return formatResultColumnValue({
        value: getMedian(attributions, type),
        type:
          type === ColumnTypes.Integer || type === ColumnTypes.Rating
            ? ColumnTypes.Float
            : type,
        d,
        n,
      });
    case AttributionAggregation.StdDev:
      if (type === ColumnTypes.Date) {
        const stdDev = getStdDev(attributions, type);
        return stdDev === null ? '' : toTimespan(stdDev, t);
      }
      return formatResultColumnValue({
        value: getStdDev(attributions, type),
        type:
          type === ColumnTypes.Integer || type === ColumnTypes.Rating
            ? ColumnTypes.Float
            : type,
        d,
        n,
      });
    default:
      // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
      throw new Error(`Unsupported aggregation: ${aggregation}`);
  }
}

function getMin(
  attributions: AnalyzeCachedAttributionsFields[],
  type: ColumnTypes,
) {
  const values = getValuesAsNumbers(attributions, type);
  if (!values.length) {
    return null;
  }
  const min = Math.min(...values);
  return type === ColumnTypes.Date ? new Date(min) : min;
}

function getMax(
  attributions: AnalyzeCachedAttributionsFields[],
  type: ColumnTypes,
) {
  const values = getValuesAsNumbers(attributions, type);
  if (!values.length) {
    return null;
  }
  const max = Math.max(...values);
  return type === ColumnTypes.Date ? new Date(max) : max;
}

function getMean(
  attributions: AnalyzeCachedAttributionsFields[],
  type: ColumnTypes,
) {
  const values = getValuesAsNumbers(attributions, type);
  if (!values.length) {
    return null;
  }
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return type === ColumnTypes.Date ? new Date(mean) : mean;
}

function getMedian(
  attributions: AnalyzeCachedAttributionsFields[],
  type: ColumnTypes,
) {
  const sortedValues = getValuesAsNumbers(attributions, type).sort(
    (a, b) => a - b,
  );
  if (!sortedValues.length) {
    return null;
  }

  let median: number;
  if (sortedValues.length === 1) {
    median = sortedValues[0]!;
  } else if (sortedValues.length % 2 === 0) {
    const upper = Math.round(sortedValues.length / 2);
    median = (sortedValues[upper - 1]! + sortedValues[upper]!) / 2;
  } else {
    median = sortedValues[Math.floor(sortedValues.length / 2)]!;
  }

  return type === ColumnTypes.Date ? new Date(median) : median;
}

function getStdDev(
  attributions: AnalyzeCachedAttributionsFields[],
  type: ColumnTypes,
) {
  const values = getValuesAsNumbers(attributions, type);
  if (!values.length) {
    return null;
  }
  const mean = getMean(attributions, type) as number;
  const variance =
    values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return type === ColumnTypes.Date
    ? Math.sqrt(variance) / 1000 // seconds
    : Math.sqrt(variance);
}

function getValuesAsNumbers(
  attributions: AnalyzeCachedAttributionsFields[],
  type: ColumnTypes,
) {
  if (
    ![
      ColumnTypes.Integer,
      ColumnTypes.Rating,
      ColumnTypes.Float,
      ColumnTypes.Date,
    ].includes(type)
  ) {
    throw new Error(`Aggregation not available for: ${type}`);
  }
  return attributions
    .map((a) => {
      switch (type) {
        case ColumnTypes.Integer:
        case ColumnTypes.Rating:
          return a.integer_value;
        case ColumnTypes.Float:
          return a.float_value;
        case ColumnTypes.Date:
          return a.date_value ? new Date(a.date_value).getTime() : null;
        default:
          throw new Error(`Unsupported type: ${type}`);
      }
    })
    .filter((v) => v !== null);
}

function toTimespan(seconds: number, t: TFunc) {
  seconds = round(seconds, 1);
  const minutes = round(seconds / 60, 1);
  const hours = round(minutes / 60, 1);
  const days = round(hours / 24, 1);
  if (seconds < 60)
    return `${seconds} ${t('base.timespan.second', Math.floor(seconds))}`;
  else if (minutes < 60)
    return `${minutes} ${t('base.timespan.minute', Math.floor(minutes))}`;
  else if (hours < 24)
    return `${hours} ${t('base.timespan.hour', Math.floor(hours))}`;
  else return `${days} ${t('base.timespan.day', Math.floor(days))}`;
}

function round(value: number, decimals: number) {
  return Math.round(value * 10 ** decimals) / 10 ** decimals;
}
