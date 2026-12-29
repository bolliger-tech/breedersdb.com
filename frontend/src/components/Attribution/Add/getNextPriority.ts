// The fields of disabled attributes are left out of the form, so the
// priorities can have gaps and the number of fields may already be in use.
export function getNextPriority(fields: { priority: number }[]): number {
  return Math.max(-1, ...fields.map((field) => field.priority)) + 1;
}
