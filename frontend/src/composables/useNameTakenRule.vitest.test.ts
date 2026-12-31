import { describe, it, expect, onTestFinished, vi } from 'vitest';
import { fromValue, never } from 'wonka';
import {
  mountComposable,
  urqlFailure,
  type MockQuery,
} from 'src/utils/testHelpers';
import { useNameTakenRule, type NamedEntityType } from './useNameTakenRule';

type TableName = 'crossings' | 'lots' | 'cultivars' | 'plant_groups';
type Row = { id: number; name?: string; name_override?: string | null };
type Rows = Record<TableName, Row[]>;
type Where = Record<string, { _eq?: unknown; _neq?: unknown }>;

const tableNames: TableName[] = [
  'crossings',
  'lots',
  'cultivars',
  'plant_groups',
];

// A fake Hasura: answers each table's where clause from the given rows.
function makeServer(rows: Partial<Rows>): MockQuery {
  return (request) => {
    const variables = request.variables as Record<TableName, Where>;
    const matches = (row: Row, where: Where) =>
      Object.entries(where).every(([column, condition]) => {
        const value = row[column as keyof Row];
        if ('_eq' in condition) return value === condition._eq;
        if ('_neq' in condition) return value !== condition._neq;
        throw new Error(`Unsupported condition ${JSON.stringify(condition)}`);
      });

    const data = Object.fromEntries(
      tableNames.map((table) => [
        table,
        (rows[table] ?? [])
          .filter((row) => matches(row, variables[table]))
          .map(({ id }) => ({ id })),
      ]),
    );
    return fromValue({ data });
  };
}

function mountNameTakenRule(
  executeQuery: MockQuery,
  entityType: NamedEntityType,
  existingId?: number,
) {
  const { result, wrapper } = mountComposable(
    () => useNameTakenRule({ entityType, existingId }),
    { urqlMock: { executeQuery } },
  );
  const { nameTakenRule } = result;
  return { wrapper, nameTakenRule };
}

const rows: Rows = {
  crossings: [{ id: 1, name: 'TopRes' }],
  lots: [{ id: 1, name_override: 'Early' }],
  cultivars: [{ id: 1, name_override: 'Topaz' }],
  plant_groups: [{ id: 1, name_override: 'Mother' }],
};

describe('useNameTakenRule', () => {
  it('passes an empty value without a query', async () => {
    const { nameTakenRule } = mountNameTakenRule(() => {
      throw new Error('queried for an empty value');
    }, 'plantGroup');
    expect(await nameTakenRule('')).toBe(true);
    expect(await nameTakenRule(null)).toBe(true);
  });

  it('passes a name no entity uses', async () => {
    const { nameTakenRule } = mountNameTakenRule(
      makeServer(rows),
      'plantGroup',
    );
    expect(await nameTakenRule('Free')).toBe(true);
  });

  it.each([
    ['TopRes', 'This name is already used by a crossing.'],
    ['Early', 'This name is already used by a lot.'],
    ['Topaz', 'This name is already used by a cultivar.'],
    ['Mother', 'This name is already used by a group.'],
  ])('names the type of the entity using %s', async (name, message) => {
    const { nameTakenRule } = mountNameTakenRule(
      makeServer(rows),
      'plantGroup',
    );
    expect(await nameTakenRule(name)).toBe(message);
  });

  it('passes the name of the entity being edited', async () => {
    const { nameTakenRule } = mountNameTakenRule(
      makeServer(rows),
      'plantGroup',
      1,
    );
    expect(await nameTakenRule('Mother')).toBe(true);
  });

  it('still rejects other types whose row has the same id', async () => {
    const { nameTakenRule } = mountNameTakenRule(
      makeServer(rows),
      'plantGroup',
      1,
    );
    expect(await nameTakenRule('Topaz')).toBe(
      'This name is already used by a cultivar.',
    );
  });

  it('passes if the form is closed during the check', async () => {
    // the query is cancelled, so no response will ever arrive
    const { wrapper, nameTakenRule } = mountNameTakenRule(
      () => never,
      'plantGroup',
    );
    const check = nameTakenRule('TopRes');
    await new Promise((resolve) => setTimeout(resolve, 1));
    wrapper.unmount();
    expect(await check).toBe(true);
  });

  it.each<[string, MockQuery]>([
    ['the query fails', urqlFailure()],
    ['the response has no data', () => fromValue({ data: undefined })],
  ])('says that the check failed if %s', async (_, response) => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(() => logError.mockRestore());
    const { nameTakenRule } = mountNameTakenRule(response, 'plantGroup');

    expect(await nameTakenRule('TopRes')).toBe(
      'Could not check this value. It is checked again when you save.',
    );
    expect(logError).toHaveBeenCalled();
  });
});
