import { describe, it, expect, onTestFinished, vi } from 'vitest';
import { fromValue } from 'wonka';
import {
  mountComposable,
  urqlFailure,
  urqlResp,
  type MockQuery,
} from 'src/utils/testHelpers';
import type { AttributeCardinalities } from 'src/graphql';
import { useCardinalityChangeRule } from './useCardinalityChangeRule';

function mountRule({
  attributeId,
  initialCardinality,
  duplicatedEntitiesCount = 0,
  response = urqlResp({
    attributes_by_pk: { duplicated_entities_count: duplicatedEntitiesCount },
  }),
}: {
  attributeId: number | undefined;
  initialCardinality: AttributeCardinalities;
  duplicatedEntitiesCount?: number;
  response?: MockQuery;
}) {
  const executeQuery = vi.fn(response);
  const { result } = mountComposable(
    () => useCardinalityChangeRule({ attributeId, initialCardinality }),
    { urqlMock: { executeQuery } },
  );
  const { cardinalityChangeRule } = result;
  return { cardinalityChangeRule, executeQuery };
}

describe('useCardinalityChangeRule', () => {
  it('accepts any cardinality for a new attribute', async () => {
    const { cardinalityChangeRule, executeQuery } = mountRule({
      attributeId: undefined,
      initialCardinality: 'REPEATABLE',
      duplicatedEntitiesCount: 3,
    });

    expect(await cardinalityChangeRule('UNIQUE_BLOCK')).toBe(true);
    expect(executeQuery).not.toHaveBeenCalled();
  });

  it('accepts staying repeatable', async () => {
    const { cardinalityChangeRule, executeQuery } = mountRule({
      attributeId: 1,
      initialCardinality: 'REPEATABLE',
      duplicatedEntitiesCount: 3,
    });

    expect(await cardinalityChangeRule('REPEATABLE')).toBe(true);
    expect(executeQuery).not.toHaveBeenCalled();
  });

  it('accepts changes of an attribute that is already unique', async () => {
    const { cardinalityChangeRule, executeQuery } = mountRule({
      attributeId: 1,
      initialCardinality: 'UNIQUE_BLOCK',
      duplicatedEntitiesCount: 3,
    });

    expect(await cardinalityChangeRule('UNIQUE_REPLACE')).toBe(true);
    expect(executeQuery).not.toHaveBeenCalled();
  });

  it('accepts a switch to unique without duplicates', async () => {
    const { cardinalityChangeRule } = mountRule({
      attributeId: 1,
      initialCardinality: 'REPEATABLE',
      duplicatedEntitiesCount: 0,
    });

    expect(await cardinalityChangeRule('UNIQUE_REPLACE')).toBe(true);
  });

  it('rejects a switch to unique with duplicates', async () => {
    const { cardinalityChangeRule, executeQuery } = mountRule({
      attributeId: 1,
      initialCardinality: 'REPEATABLE',
      duplicatedEntitiesCount: 3,
    });

    expect(await cardinalityChangeRule('UNIQUE_BLOCK')).toBe(
      "Can't limit this attribute to once only: 3 entities have more than one value of it. Remove the duplicates first.",
    );
    expect(executeQuery.mock.calls[0]![0].variables).toEqual({ id: 1 });
  });

  it.each<[string, MockQuery]>([
    ['the query fails', urqlFailure()],
    ['the response has no data', () => fromValue({ data: undefined })],
  ])('says that the check failed if %s', async (_, response) => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => logError.mockRestore());
    const { cardinalityChangeRule } = mountRule({
      attributeId: 1,
      initialCardinality: 'REPEATABLE',
      response,
    });

    expect(await cardinalityChangeRule('UNIQUE_BLOCK')).toBe(
      'Could not check this value. It is checked again when you save.',
    );
    expect(logError).toHaveBeenCalled();
  });
});
