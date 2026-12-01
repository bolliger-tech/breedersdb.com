import { describe, it, expect } from 'vitest';
import { defineComponent } from 'vue';
import { fromValue, never } from 'wonka';
import { mount, type MockQuery } from 'src/utils/testHelpers';
import { useNameHolder, type NamedEntityType } from './useNameHolder';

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

function mountNameHolder(
  executeQuery: MockQuery,
  entity: NamedEntityType,
  existingId?: number,
) {
  const wrapper = mount(
    defineComponent({
      template: '<div />',
      setup: () => useNameHolder({ entityType: entity, existingId }),
    }),
    { urqlMock: { executeQuery } },
  );
  const { findNameHolder } = wrapper.vm;
  return { wrapper, findNameHolder };
}

const rows: Rows = {
  crossings: [{ id: 1, name: 'TopRes' }],
  lots: [{ id: 1, name_override: 'Early' }],
  cultivars: [{ id: 1, name_override: 'Topaz' }],
  plant_groups: [{ id: 1, name_override: 'Mother' }],
};

describe('useNameHolder', () => {
  it('returns null if no entity uses the name', async () => {
    const { findNameHolder } = mountNameHolder(makeServer(rows), 'plantGroup');
    expect(await findNameHolder('Free')).toBeNull();
  });

  it.each<[string, NamedEntityType]>([
    ['TopRes', 'crossing'],
    ['Early', 'lot'],
    ['Topaz', 'cultivar'],
    ['Mother', 'plantGroup'],
  ])('returns the type of the entity using %s', async (name, holder) => {
    const { findNameHolder } = mountNameHolder(makeServer(rows), 'plantGroup');
    expect(await findNameHolder(name)).toBe(holder);
  });

  it('ignores the entity being edited', async () => {
    const { findNameHolder } = mountNameHolder(
      makeServer(rows),
      'plantGroup',
      1,
    );
    expect(await findNameHolder('Mother')).toBeNull();
  });

  it('still reports other types whose row has the same id', async () => {
    const { findNameHolder } = mountNameHolder(
      makeServer(rows),
      'plantGroup',
      1,
    );
    expect(await findNameHolder('Topaz')).toBe('cultivar');
  });

  it('returns null if the form is closed during the check', async () => {
    // the query is cancelled, so no response will ever arrive
    const { wrapper, findNameHolder } = mountNameHolder(
      () => never,
      'plantGroup',
    );
    const check = findNameHolder('TopRes');
    await new Promise((resolve) => setTimeout(resolve, 1));
    wrapper.unmount();
    expect(await check).toBeNull();
  });

  it('fails if the response has no data', async () => {
    const { findNameHolder } = mountNameHolder(
      () => fromValue({ data: undefined }),
      'plantGroup',
    );
    await expect(findNameHolder('TopRes')).rejects.toThrow();
  });
});
