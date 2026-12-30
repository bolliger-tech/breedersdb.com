import { test, expect, beforeEach, afterEach } from 'bun:test';
import { postOrFail } from '../fetch';

let lotId: number;

beforeEach(async () => {
  const resp = await postOrFail({
    query: /* GraphQL */ `
      mutation InsertLot {
        insert_lots_one(
          object: {
            name_segment: "24A"
            crossing: { data: { name: "Abcd" } }
            orchard: { data: { name: "Orchard 1" } }
          }
        ) {
          id
        }
      }
    `,
  });
  lotId = resp.data.insert_lots_one.id;
});

afterEach(async () => {
  await postOrFail({
    query: /* GraphQL */ `
      mutation DeleteAll {
        delete_cultivars(where: {}) {
          affected_rows
        }
        delete_lots(where: {}) {
          affected_rows
        }
        delete_crossings(where: {}) {
          affected_rows
        }
        delete_orchards(where: {}) {
          affected_rows
        }
      }
    `,
  });
});

async function insertCultivars(
  cultivars: { name_segment: string; name_override?: string }[],
) {
  const resp = await postOrFail({
    query: /* GraphQL */ `
      mutation InsertCultivars($objects: [cultivars_insert_input!]!) {
        insert_cultivars(objects: $objects) {
          returning {
            id
          }
        }
      }
    `,
    variables: {
      objects: cultivars.map((c) => ({ lot_id: lotId, ...c })),
    },
  });
  return resp.data.insert_cultivars.returning.map((c: { id: number }) => c.id);
}

async function queryNextFree(excludeCultivarId?: number) {
  const resp = await postOrFail({
    query: /* GraphQL */ `
      query NextFree($id: Int!, $exclude: Int) {
        lots_by_pk(id: $id) {
          next_free_cultivar_name_segment(
            args: { exclude_cultivar_id: $exclude }
          )
        }
      }
    `,
    variables: { id: lotId, exclude: excludeCultivarId },
  });
  return resp.data.lots_by_pk.next_free_cultivar_name_segment;
}

test('empty lot', async () => {
  expect(await queryNextFree()).toBe('001');
});

test('first gap', async () => {
  await insertCultivars([
    { name_segment: '001' },
    { name_segment: '002' },
    { name_segment: '004' },
  ]);

  expect(await queryNextFree()).toBe('003');
});

test('cultivars of other lots do not count', async () => {
  await postOrFail({
    query: /* GraphQL */ `
      mutation InsertLot {
        insert_lots_one(
          object: {
            name_segment: "24B"
            crossing: { data: { name: "Efgh" } }
            orchard: { data: { name: "Orchard 2" } }
            cultivars: { data: { name_segment: "001" } }
          }
        ) {
          id
        }
      }
    `,
  });
  expect(await queryNextFree()).toBe('001');
});

test('cultivars with a name override count', async () => {
  await insertCultivars([{ name_segment: '001', name_override: 'Gala' }]);

  expect(await queryNextFree()).toBe('002');
});

test('all taken', async () => {
  await insertCultivars(
    Array.from({ length: 999 }, (_, i) => ({
      name_segment: String(i + 1).padStart(3, '0'),
    })),
  );

  expect(await queryNextFree()).toBeNull();
});

test('excluded cultivar does not count', async () => {
  const [firstId] = await insertCultivars([
    { name_segment: '001' },
    { name_segment: '002' },
  ]);

  expect(await queryNextFree(firstId)).toBe('001');
});
