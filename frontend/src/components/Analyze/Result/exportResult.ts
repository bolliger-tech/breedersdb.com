import { XLSX_FORMATS } from 'src/composables/useExport';
import type { CellObject } from 'xlsx';
import {
  getAttachmentUrlRelative,
  getAttributionDownloadFileName,
  getImageUrlRelative,
  getLinkCell,
} from 'src/utils/assetUtils';

import { getAttributedEntityName } from 'src/utils/attributeUtils';
import {
  type AnalyzeCachedAttributionsFields,
  attributionValueKeys,
} from './filterToQuery';

export type AnalyzeCachedAttributionsValueFields = Pick<
  AnalyzeCachedAttributionsFields,
  | 'integer_value'
  | 'float_value'
  | 'text_value'
  | 'boolean_value'
  | 'date_value'
>;

export type AnalyzeCachedAttributionsObjectFields = Pick<
  AnalyzeCachedAttributionsFields,
  'plant' | 'plant_group' | 'cultivar' | 'lot'
>;

export const attributionObjectKeys: (keyof AnalyzeCachedAttributionsObjectFields)[] =
  ['plant', 'plant_group', 'cultivar', 'lot'];

export function getAttributionObjectName(
  attribution: AnalyzeCachedAttributionsFields,
) {
  return getAttributedEntityName(attribution) ?? 'unknown';
}

export function getAttributionObjectType(
  attribution: AnalyzeCachedAttributionsFields,
) {
  return attribution.plant
    ? 'plant'
    : attribution.plant_group
      ? 'plant_group'
      : attribution.cultivar
        ? 'cultivar'
        : attribution.lot
          ? 'lot'
          : 'unknown';
}

export function getAttributionObjectId(
  attribution: AnalyzeCachedAttributionsFields,
) {
  return (
    attribution.plant_id ??
    attribution.plant_group_id ??
    attribution.cultivar_id ??
    attribution.lot_id ??
    'unknown'
  );
}

function getAssetCell(
  attribution: AnalyzeCachedAttributionsFields,
  fileName: string,
  getUrl: typeof getImageUrlRelative | typeof getAttachmentUrlRelative,
) {
  const downloadFileName = getAttributionDownloadFileName(
    attribution,
    fileName,
  );
  return getLinkCell(getUrl({ fileName, downloadFileName }));
}

function attributionValueToXlsx(attribution: AnalyzeCachedAttributionsFields) {
  if (attribution.not_attributable) {
    // not translated: statistics tools read "NA" as a missing value
    return 'NA';
  }

  const valueKey = attributionValueKeys.find(
    (key) => attribution[key] !== null,
  );
  const value =
    !valueKey || !(valueKey in attribution) || attribution[valueKey] === null
      ? null
      : valueKey === 'date_value'
        ? ({
            t: 'd',
            v: new Date(attribution[valueKey]),
            z: XLSX_FORMATS.date,
          } as CellObject)
        : valueKey === 'boolean_value'
          ? !!attribution[valueKey]
          : attribution.data_type === 'PHOTO'
            ? getAssetCell(
                attribution,
                attribution[valueKey] as string,
                getImageUrlRelative,
              )
            : attribution.data_type === 'ATTACHMENT'
              ? getAssetCell(
                  attribution,
                  attribution[valueKey] as string,
                  getAttachmentUrlRelative,
                )
              : attribution[valueKey];
  return value;
}

export function attributionToXlsx(
  attribution: AnalyzeCachedAttributionsFields,
) {
  const value = attributionValueToXlsx(attribution);
  const entityName = getAttributionObjectName(attribution);
  const objectType = getAttributionObjectType(attribution);
  return {
    ...(Object.fromEntries(
      Object.entries(attribution)
        .filter(([k]) => !attributionObjectKeys.find((key) => key === k))
        .map(([k, v]) => [
          k,
          !v
            ? v
            : k === 'photo_note'
              ? getAssetCell(attribution, v as string, getImageUrlRelative)
              : k === 'created'
                ? new Date(v as string)
                : v,
        ]),
    ) as { [x: string]: string | number | boolean | Date | CellObject }),
    value,
    attributed_object_type: objectType,
    attributed_object_name: entityName,
  };
}
