import type {
  AttributeCardinalities,
  AttributeDataTypes,
  AttributeTypes,
} from 'src/graphql';
import { ColumnTypes } from './columnTypes';
import type { DFunc, NFunc, TFunc } from 'src/composables/useI18n';

export type PrimitiveColumnValue =
  string | number | Date | null | boolean | undefined;

export function dataTypeToColumnTypes(dataType: AttributeDataTypes) {
  const type = {
    TEXT: ColumnTypes.Citext,
    INTEGER: ColumnTypes.Integer,
    FLOAT: ColumnTypes.Float,
    BOOLEAN: ColumnTypes.Boolean,
    DATE: ColumnTypes.Date,
    PHOTO: ColumnTypes.Photo,
    ATTACHMENT: ColumnTypes.Attachment,
    RATING: ColumnTypes.Rating,
    ENUM: ColumnTypes.Enum,
  }[dataType];

  if (typeof type === 'undefined') {
    throw Error(`Unknown attribute.data_type: ${dataType}`);
  }

  return type;
}

// types whose value is a stored file (its name is in text_value)
export type FileColumnTypes = ColumnTypes.Photo | ColumnTypes.Attachment;

export function isFileColumnType(type: ColumnTypes): type is FileColumnTypes {
  return type === ColumnTypes.Photo || type === ColumnTypes.Attachment;
}

export function isFileDataType(dataType: AttributeDataTypes) {
  return isFileColumnType(dataTypeToColumnTypes(dataType));
}

export function dataTypeToLabel(dataType: AttributeDataTypes, t: TFunc) {
  const type = {
    TEXT: t('attributes.dataTypes.text'),
    INTEGER: t('attributes.dataTypes.integer'),
    FLOAT: t('attributes.dataTypes.float'),
    BOOLEAN: t('attributes.dataTypes.boolean'),
    DATE: t('attributes.dataTypes.date'),
    PHOTO: t('attributes.dataTypes.photo'),
    ATTACHMENT: t('attributes.dataTypes.attachment'),
    RATING: t('attributes.dataTypes.rating'),
    ENUM: t('attributes.dataTypes.enum'),
  }[dataType];

  if (typeof type === 'undefined') {
    throw Error(`Unknown attribute.data_type: ${dataType}`);
  }

  return type;
}

export function attributeTypeToLabel(attributeType: AttributeTypes, t: TFunc) {
  const type = {
    OBSERVATION: t('attributes.attributeTypes.observation'),
    SAMPLE: t('attributes.attributeTypes.sample'),
    TREATMENT: t('attributes.attributeTypes.treatment'),
    OTHER: t('attributes.attributeTypes.other'),
  }[attributeType];

  if (typeof type === 'undefined') {
    throw Error(`Unknown attribute.attribute_type: ${attributeType}`);
  }

  return type;
}

export function cardinalityToLabel(
  cardinality: AttributeCardinalities,
  t: TFunc,
) {
  const label = {
    REPEATABLE: t('attributes.cardinalities.repeatable'),
    UNIQUE_BLOCK: t('attributes.cardinalities.uniqueBlock'),
    UNIQUE_REPLACE: t('attributes.cardinalities.uniqueReplace'),
  }[cardinality];

  if (typeof label === 'undefined') {
    throw Error(`Unknown attribute.cardinality: ${cardinality}`);
  }

  return label;
}

export function formatResultColumnValue({
  value,
  type,
  d,
  n,
}: {
  value: string | number | Date | null | boolean | undefined;
  type: Exclude<ColumnTypes, FileColumnTypes>;
  d: DFunc;
  n: NFunc;
}) {
  if (null === value || undefined === value) {
    return '';
  }

  if (typeof value === 'boolean') {
    return value ? '✓' : '✕';
  }

  if (typeof value === 'number') {
    if (type === ColumnTypes.Integer || type === ColumnTypes.Rating) {
      return n(parseInt(value.toString()));
    } else if (type === ColumnTypes.Float) {
      return n(parseFloat(value.toString()));
    }
    return value.toString();
  }

  if (type === ColumnTypes.Date) {
    return d(value, 'Ymd');
  } else if (type === ColumnTypes.DateTime) {
    return d(value, 'YmdHis');
  }

  return value.toString();
}

export function getAttributionValue({
  integer_value,
  float_value,
  text_value,
  boolean_value,
  date_value,
}: {
  integer_value?: number | null;
  float_value?: number | null;
  text_value?: string | null;
  boolean_value?: boolean | null;
  date_value?: string | null;
}) {
  return (
    integer_value ?? float_value ?? text_value ?? boolean_value ?? date_value
  );
}

// Photos and attachments are shown as images and links, so they have no text
// value.
export function formatAttributionValue({
  attribution,
  d,
  n,
  t,
}: {
  attribution: Parameters<typeof getAttributionValue>[0] & {
    data_type: AttributeDataTypes;
    not_attributable: boolean;
  };
  d: DFunc;
  n: NFunc;
  t: TFunc;
}) {
  if (attribution.not_attributable) {
    return t('attributions.notAttributable.short');
  }

  const type = dataTypeToColumnTypes(attribution.data_type);

  if (isFileColumnType(type)) {
    return '';
  }

  return formatResultColumnValue({
    value: getAttributionValue(attribution),
    type,
    d,
    n,
  });
}

export function getAttributedEntityName(attribution: {
  plant?: { label_id: string } | null;
  plant_group?: { display_name: string } | null;
  cultivar?: { display_name: string } | null;
  lot?: { display_name: string } | null;
}) {
  return (
    attribution.plant?.label_id ??
    attribution.plant_group?.display_name ??
    attribution.cultivar?.display_name ??
    attribution.lot?.display_name
  );
}
