import { test, expect, beforeEach, afterEach, describe } from 'bun:test';
import { SQL, randomUUIDv7 } from 'bun';
import { postOrFail } from '../fetch';

// Saves a new attribution so that a client can safely send the mutation again
// if it does not know whether the first one was handled:
// 1. `lock` creates the attribution, or waits for the transaction of an earlier
//    run and locks its attribution. Only then does the delete see its values.
// 2. The delete removes the values of an earlier run, because the cardinality
//    trigger of attribution_values runs before `on_conflict`.
// 3. The last step adds the values.
const insertMutation = /* GraphQL */ `
  mutation InsertAttributions(
    $offlineId: uuid!
    $formId: Int!
    $author: citext!
    $lotId: Int!
    $attributionValues: [attribution_values_insert_input!]!
  ) {
    lock: insert_attributions_one(
      object: {
        offline_id: $offlineId
        attribution_form_id: $formId
        author: $author
        date_attributed: "2024-01-01"
        lot_id: $lotId
      }
      on_conflict: {
        constraint: attributions_offline_id_key
        update_columns: [author, date_attributed]
      }
    ) {
      id
    }
    delete_attribution_values(
      where: { attribution: { offline_id: { _eq: $offlineId } } }
    ) {
      affected_rows
    }
    insert_attributions_one(
      object: {
        offline_id: $offlineId
        attribution_form_id: $formId
        author: $author
        date_attributed: "2024-01-01"
        lot_id: $lotId
        attribution_values: { data: $attributionValues }
      }
      on_conflict: {
        constraint: attributions_offline_id_key
        update_columns: [author, date_attributed]
      }
    ) {
      id
    }
  }
`;

const CARDINALITIES = ['REPEATABLE', 'UNIQUE_BLOCK', 'UNIQUE_REPLACE'] as const;

let ids: { form: number; lot: number };

beforeEach(async () => {
  const { data } = await postOrFail({
    query: /* GraphQL */ `
      mutation Setup {
        insert_lots_one(
          object: {
            name_segment: "24A"
            crossing: { data: { name: "Cross1" } }
            orchard: { data: { name: "Orchard 1" } }
          }
        ) {
          id
        }
        insert_attribution_forms_one(object: { name: "Form 1" }) {
          id
        }
      }
    `,
  });
  ids = {
    form: data.insert_attribution_forms_one.id,
    lot: data.insert_lots_one.id,
  };
});

afterEach(async () => {
  await postOrFail({
    query: /* GraphQL */ `
      mutation DeleteAll {
        delete_attribution_values(where: {}) {
          affected_rows
        }
        delete_attributions(where: {}) {
          affected_rows
        }
        delete_attribution_forms(where: {}) {
          affected_rows
        }
        delete_lots(where: {}) {
          affected_rows
        }
        delete_crossings(where: {}) {
          affected_rows
        }
        delete_attributes(where: {}) {
          affected_rows
        }
        delete_orchards(where: {}) {
          affected_rows
        }
      }
    `,
  });
});

async function createAttribute(cardinality: string): Promise<number> {
  const { data } = await postOrFail({
    query: /* GraphQL */ `
      mutation InsertAttribute($cardinality: attribute_cardinalities_enum!) {
        insert_attributes_one(
          object: {
            name: "Attribute 1"
            data_type: TEXT
            attribute_type: OBSERVATION
            cardinality: $cardinality
          }
        ) {
          id
        }
      }
    `,
    variables: { cardinality },
  });
  return data.insert_attributes_one.id;
}

/** @returns the id of the attribution */
async function save(
  offlineId: string,
  attributeId: number,
  { author = 'Author', value }: { author?: string; value: string },
): Promise<number> {
  const { data } = await postOrFail({
    query: insertMutation,
    variables: {
      offlineId,
      formId: ids.form,
      author,
      lotId: ids.lot,
      attributionValues: [{ attribute_id: attributeId, text_value: value }],
    },
  });
  return data.insert_attributions_one.id;
}

async function getAttributions() {
  const { data } = await postOrFail({
    query: /* GraphQL */ `
      query Attributions {
        attributions(order_by: { id: asc }) {
          id
          author
          attribution_values {
            text_value
          }
          cached_attributions {
            author
            text_value
          }
        }
      }
    `,
  });
  return data.attributions;
}

describe.each(CARDINALITIES)('a %s attribute', (cardinality) => {
  test('a repeated save leaves one attribution with the latest values', async () => {
    const attributeId = await createAttribute(cardinality);
    const offlineId = randomUUIDv7();

    const firstId = await save(offlineId, attributeId, { value: 'first' });
    const secondId = await save(offlineId, attributeId, {
      author: 'Changed',
      value: 'second',
    });

    expect(secondId).toBe(firstId);
    expect(await getAttributions()).toEqual([
      {
        id: firstId,
        author: 'Changed',
        attribution_values: [{ text_value: 'second' }],
        cached_attributions: [{ author: 'Changed', text_value: 'second' }],
      },
    ]);
  });

  test('a repeated save during the first one leaves one attribution with one value', async () => {
    const attributeId = await createAttribute(cardinality);
    const offlineId = randomUUIDv7();

    const [firstId, secondId] = await runOverlapping(attributeId, [
      () => save(offlineId, attributeId, { value: 'first' }),
      () => save(offlineId, attributeId, { value: 'second' }),
    ]);

    expect(secondId).toBe(firstId);
    expect(await getAttributions()).toMatchObject([
      { id: firstId, attribution_values: [{ text_value: 'second' }] },
    ]);
  });
});

test('saves with different IDs are different attributions', async () => {
  const attributeId = await createAttribute('REPEATABLE');

  await save(randomUUIDv7(), attributeId, { value: 'same' });
  await save(randomUUIDv7(), attributeId, { value: 'same' });

  expect(await getAttributions()).toHaveLength(2);
});

/**
 * Starts the second save while the transaction of the first one is open: the
 * insert of a value waits for the lock on its attribute.
 */
async function runOverlapping(
  attributeId: number,
  [first, second]: [() => Promise<number>, () => Promise<number>],
) {
  // like the default database of run.sh
  const database = process.env.POSTGRES_DB ?? 'test';
  await using sql = new SQL(
    `postgres://postgres:postgres@localhost:5432/${database}`,
  );

  // The transaction must not wait for the saves, because they wait for it.
  let saves: Promise<number>[] = [];
  await sql.begin(async (transaction) => {
    await transaction`select from attributes where id = ${attributeId} for update`;
    saves = [first()];
    await waitForBlockedSessions(sql, 1);
    saves.push(second());
    await waitForBlockedSessions(sql, 2);
  });
  return Promise.all(saves);
}

async function waitForBlockedSessions(sql: SQL, count: number) {
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    const [{ blocked }] = await sql`
      select count(*)::int as blocked
      from pg_stat_activity
      where datname = current_database() and wait_event_type = 'Lock'`;
    if (blocked === count) return;
    await Bun.sleep(20);
  }
  throw new Error(`Expected ${count} sessions that wait for a lock`);
}
