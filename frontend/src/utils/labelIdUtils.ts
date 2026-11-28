export class LabelIdUtils {
  constructor(
    public readonly prefix: string,
    private readonly unprefixedLabelIdLength: number,
  ) {}

  public isPrefixed(labelId: string | null | undefined): labelId is string {
    return !!(labelId && labelId.startsWith(this.prefix));
  }

  public getPrefix(labelId: string | null | undefined) {
    return this.isPrefixed(labelId) ? this.prefix : null;
  }

  public removePrefix(labelId: string | null | undefined) {
    return this.isPrefixed(labelId)
      ? labelId.substring(this.prefix.length)
      : (labelId ?? '');
  }

  public addPrefix(labelId: string | null | undefined) {
    return this.isPrefixed(labelId)
      ? labelId
      : `${this.prefix}${labelId ?? ''}`;
  }

  public isZeroFilled(labelId: string | null | undefined): labelId is string {
    return (
      (!this.isPrefixed(labelId) &&
        (labelId ?? '').length === this.unprefixedLabelIdLength) ||
      (labelId ?? '').length ===
        this.unprefixedLabelIdLength + this.prefix.length
    );
  }

  public getLeadingZeroes(labelId: string | null | undefined) {
    return this.removePrefix(labelId).match(/^0*/)?.[0] || '';
  }

  public getSignificantDigits(labelId: string | null | undefined) {
    return this.removePrefix(labelId).replace(/^0*/, '');
  }

  public zeroFill(labelId: string | null | undefined) {
    const zeroFilledDigits = this.getSignificantDigits(labelId).padStart(
      this.unprefixedLabelIdLength,
      '0',
    );
    return `${this.getPrefix(labelId) || ''}${zeroFilledDigits}`;
  }

  public isValid(labelId: string | null | undefined): labelId is string {
    const unprefixed = this.removePrefix(labelId);
    const pattern = new RegExp(`^[0-9]{${this.unprefixedLabelIdLength}}$`);
    return pattern.test(unprefixed) && parseInt(unprefixed, 10) > 0;
  }

  // Returns the zero-filled, prefixed label ID, if the search term is one.
  public parseSearchTerm(searchTerm: string) {
    const pattern = new RegExp(`^${this.prefix}?\\d+$`, 'i');
    if (!pattern.test(searchTerm)) {
      return null;
    }
    return this.addPrefix(this.zeroFill(searchTerm.toLocaleUpperCase()));
  }
}

// Prefixes must never change, as printed labels can't be recalled (ADR 0003).
export const LABEL_ID_DIGITS = 8;
export const plantLabelIdUtils = new LabelIdUtils('#', LABEL_ID_DIGITS);
export const plantGroupLabelIdUtils = new LabelIdUtils('G', LABEL_ID_DIGITS);
export const lotLabelIdUtils = new LabelIdUtils('L', LABEL_ID_DIGITS);
export const cultivarLabelIdUtils = new LabelIdUtils('C', LABEL_ID_DIGITS);
export const crossingLabelIdUtils = new LabelIdUtils('X', LABEL_ID_DIGITS);
export const motherPlantLabelIdUtils = new LabelIdUtils('M', LABEL_ID_DIGITS);
export const pollenLabelIdUtils = new LabelIdUtils('P', LABEL_ID_DIGITS);
export const plantRowLabelIdUtils = new LabelIdUtils('R', LABEL_ID_DIGITS);

export type LabelledEntityType =
  | 'plant'
  | 'plantGroup'
  | 'lot'
  | 'cultivar'
  | 'crossing'
  | 'motherPlant'
  | 'pollen'
  | 'plantRow';

export const labelIdUtilsByEntityType: Record<
  LabelledEntityType,
  LabelIdUtils
> = {
  plant: plantLabelIdUtils,
  plantGroup: plantGroupLabelIdUtils,
  lot: lotLabelIdUtils,
  cultivar: cultivarLabelIdUtils,
  crossing: crossingLabelIdUtils,
  motherPlant: motherPlantLabelIdUtils,
  pollen: pollenLabelIdUtils,
  plantRow: plantRowLabelIdUtils,
};

// Finds the entity by its label ID, if the search term is one.
export function makeLabelIdSearchFilters(
  utils: LabelIdUtils,
  searchTerm: string,
) {
  const labelId = utils.parseSearchTerm(searchTerm);
  return labelId ? [{ label_id: { _eq: labelId } }] : [];
}
