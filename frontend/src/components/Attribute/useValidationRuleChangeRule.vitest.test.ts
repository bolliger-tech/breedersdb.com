import { describe, it, expect, onTestFinished, vi } from 'vitest';
import { fromValue } from 'wonka';
import {
  mountComposable,
  urqlFailure,
  urqlResp,
  type MockQuery,
} from 'src/utils/testHelpers';
import {
  useValidationRuleChangeRule,
  type ValidationRuleInput,
} from './useValidationRuleChangeRule';

const initialValidationRule = { min: 0, max: 999, step: 1 };

function mountRule({
  attributeId,
  valuesNotMatchingCount = 0,
  response = urqlResp({
    attributes_by_pk: {
      values_not_matching_validation_rule_count: valuesNotMatchingCount,
    },
  }),
}: {
  attributeId: number | undefined;
  valuesNotMatchingCount?: number;
  response?: MockQuery;
}) {
  const executeQuery = vi.fn(response);
  const { result } = mountComposable(
    () => useValidationRuleChangeRule({ attributeId, initialValidationRule }),
    { urqlMock: { executeQuery } },
  );
  const { validationRuleChangeRule } = result;
  return { validationRuleChangeRule, executeQuery };
}

describe('useValidationRuleChangeRule', () => {
  it('accepts any rule for a new attribute', async () => {
    const { validationRuleChangeRule, executeQuery } = mountRule({
      attributeId: undefined,
      valuesNotMatchingCount: 3,
    });

    expect(
      await validationRuleChangeRule('max', { min: 0, max: 1, step: 1 }),
    ).toBe(true);
    expect(executeQuery).not.toHaveBeenCalled();
  });

  it('accepts a field that did not change', async () => {
    const { validationRuleChangeRule, executeQuery } = mountRule({
      attributeId: 1,
      valuesNotMatchingCount: 3,
    });

    expect(
      await validationRuleChangeRule('min', { min: 0, max: 1, step: 1 }),
    ).toBe(true);
    expect(executeQuery).not.toHaveBeenCalled();
  });

  it.each<ValidationRuleInput>([
    { min: 0, max: undefined, step: 1 },
    { min: 0, max: 1, step: undefined },
    { min: 0, max: 1, step: 0 },
    { min: 0, max: 1, step: -0.5 },
  ])(
    'leaves an incomplete rule or a step of 0 or less to the other rules: %o',
    async (rule) => {
      const { validationRuleChangeRule, executeQuery } = mountRule({
        attributeId: 1,
        valuesNotMatchingCount: 3,
      });

      expect(await validationRuleChangeRule('max', rule)).toBe(true);
      expect(executeQuery).not.toHaveBeenCalled();
    },
  );

  it('accepts a change that all values match', async () => {
    const { validationRuleChangeRule } = mountRule({
      attributeId: 1,
      valuesNotMatchingCount: 0,
    });

    expect(
      await validationRuleChangeRule('max', { min: 0, max: 2000, step: 1 }),
    ).toBe(true);
  });

  it('rejects a change that values do not match', async () => {
    const { validationRuleChangeRule, executeQuery } = mountRule({
      attributeId: 1,
      valuesNotMatchingCount: 3,
    });

    expect(
      await validationRuleChangeRule('max', { min: 0, max: 1, step: 1 }),
    ).toBe(
      "Can't change this: 3 existing values don't match the new minimum value, maximum value and step. Change or delete them first.",
    );
    expect(executeQuery.mock.calls[0]![0].variables).toEqual({
      id: 1,
      validationRule: { min: 0, max: 1, step: 1 },
    });
  });

  it('uses the singular for one value', async () => {
    const { validationRuleChangeRule } = mountRule({
      attributeId: 1,
      valuesNotMatchingCount: 1,
    });

    expect(
      await validationRuleChangeRule('step', { min: 0, max: 999, step: 2 }),
    ).toBe(
      "Can't change this: 1 existing value doesn't match the new minimum value, maximum value and step. Change or delete it first.",
    );
  });

  it.each<[string, MockQuery]>([
    ['the query fails', urqlFailure()],
    ['the response has no data', () => fromValue({ data: undefined })],
  ])('says that the check failed if %s', async (_, response) => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => logError.mockRestore());
    const { validationRuleChangeRule } = mountRule({
      attributeId: 1,
      response,
    });

    expect(
      await validationRuleChangeRule('max', { min: 0, max: 1, step: 1 }),
    ).toBe('Could not check this value. It is checked again when you save.');
    expect(logError).toHaveBeenCalled();
  });
});
