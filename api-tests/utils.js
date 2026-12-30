export const iso8601dateRegex =
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(([+-]\d\d:\d\d)|Z)?$/i;

export const validationRuleNumbersError =
  'For INTEGER, RATING and FLOAT the validation rule must contain min, max and step keys with number values.';
