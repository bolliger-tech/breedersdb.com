import { test, expect, beforeEach, afterEach, describe } from 'bun:test';
import { post, postOrFail } from '../fetch';

let ids: {
  form: number;
  lots: [number, number];
  repeatable: number;
  replace: number;
};

beforeEach(async () => {
  const { data } = await postOrFail({
    query: /* GraphQL */ `
      mutation Setup {
        insert_crossings_one(
          object: {
            name: "Cross1"
            lots: {
              data: [
                {
                  name_segment: "24A"
                  orchard: { data: { name: "Orchard 1" } }
                }
                {
                  name_segment: "24B"
                  orchard: { data: { name: "Orchard 2" } }
                }
              ]
            }
          }
        ) {
          lots(order_by: { name_segment: asc }) {
            id
          }
        }
        insert_attribution_forms_one(object: { name: "Form 1" }) {
          id
        }
        repeatable: insert_attributes_one(
          object: {
            name: "Repeatable"
            data_type: TEXT
            attribute_type: OBSERVATION
            cardinality: REPEATABLE
          }
        ) {
          id
        }
        replace: insert_attributes_one(
          object: {
            name: "Replace"
            data_type: TEXT
            attribute_type: OBSERVATION
            cardinality: UNIQUE_REPLACE
          }
        ) {
          id
        }
      }
    `,
  });
  const lots = data.insert_crossings_one.lots;
  ids = {
    form: data.insert_attribution_forms_one.id,
    lots: [lots[0].id, lots[1].id],
    repeatable: data.repeatable.id,
    replace: data.replace.id,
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

function attributionInput(lotId: number, attributeIds: number[]) {
  return {
    author: 'Author',
    date_attributed: '2024-01-01',
    attribution_form_id: ids.form,
    lot_id: lotId,
    attribution_values: {
      data: attributeIds.map((attribute_id) => ({
        attribute_id,
        text_value: 'Text',
      })),
    },
  };
}

async function insertAttribution(lotId: number, attributeIds: number[]) {
  const { data } = await postOrFail({
    query: /* GraphQL */ `
      mutation InsertAttribution($object: attributions_insert_input!) {
        insert_attributions_one(object: $object) {
          id
          attribution_values(order_by: { id: asc }) {
            id
          }
        }
      }
    `,
    variables: { object: attributionInput(lotId, attributeIds) },
  });
  const { id, attribution_values } = data.insert_attributions_one;
  return {
    id: id as number,
    valueIds: attribution_values.map((v: { id: number }) => v.id) as number[],
  };
}

async function getAttributionIds() {
  const { data } = await postOrFail({
    query: /* GraphQL */ `
      query Attributions {
        attributions(order_by: { id: asc }) {
          id
        }
      }
    `,
  });
  return data.attributions.map((a: { id: number }) => a.id);
}

async function deleteValue(id: number) {
  await postOrFail({
    query: /* GraphQL */ `
      mutation DeleteValue($id: Int!) {
        delete_attribution_values_by_pk(id: $id) {
          id
        }
      }
    `,
    variables: { id },
  });
}

describe('the last value of an attribution is removed', () => {
  test('deleting the last value deletes the attribution', async () => {
    const { valueIds } = await insertAttribution(ids.lots[0], [ids.repeatable]);

    await deleteValue(valueIds[0]!);

    expect(await getAttributionIds()).toEqual([]);
  });

  test('deleting one of several values keeps the attribution', async () => {
    const { id, valueIds } = await insertAttribution(ids.lots[0], [
      ids.repeatable,
      ids.repeatable,
    ]);

    await deleteValue(valueIds[0]!);

    expect(await getAttributionIds()).toEqual([id]);
  });

  test('UNIQUE_REPLACE deletes the older attribution', async () => {
    await insertAttribution(ids.lots[0], [ids.replace]);

    const newer = await insertAttribution(ids.lots[0], [ids.replace]);

    expect(await getAttributionIds()).toEqual([newer.id]);
  });

  test('UNIQUE_REPLACE keeps the older attribution if it has another value', async () => {
    const older = await insertAttribution(ids.lots[0], [
      ids.replace,
      ids.repeatable,
    ]);

    const newer = await insertAttribution(ids.lots[0], [ids.replace]);

    expect(await getAttributionIds()).toEqual([older.id, newer.id]);
  });

  async function changeLot(attributionId: number, lotId: number) {
    await postOrFail({
      query: /* GraphQL */ `
        mutation ChangeLot($id: Int!, $lot_id: Int!) {
          update_attributions_by_pk(
            pk_columns: { id: $id }
            _set: { lot_id: $lot_id }
          ) {
            id
          }
        }
      `,
      variables: { id: attributionId, lot_id: lotId },
    });
  }

  test('UNIQUE_REPLACE after a change of the attributed entity deletes the other attribution', async () => {
    await insertAttribution(ids.lots[0], [ids.replace]);
    const moved = await insertAttribution(ids.lots[1], [ids.replace]);

    await changeLot(moved.id, ids.lots[0]);

    expect(await getAttributionIds()).toEqual([moved.id]);
  });

  test('UNIQUE_REPLACE after a change of the attributed entity keeps the other attribution if it has another value', async () => {
    const other = await insertAttribution(ids.lots[0], [
      ids.replace,
      ids.repeatable,
    ]);
    const moved = await insertAttribution(ids.lots[1], [ids.replace]);

    await changeLot(moved.id, ids.lots[0]);

    expect(await getAttributionIds()).toEqual([other.id, moved.id]);
  });

  test('moving the last value to another attribution deletes the first one', async () => {
    const source = await insertAttribution(ids.lots[0], [ids.repeatable]);
    const target = await insertAttribution(ids.lots[0], [ids.repeatable]);

    await postOrFail({
      query: /* GraphQL */ `
        mutation MoveValue($id: Int!, $attribution_id: Int!) {
          update_attribution_values_by_pk(
            pk_columns: { id: $id }
            _set: { attribution_id: $attribution_id }
          ) {
            id
          }
        }
      `,
      variables: { id: source.valueIds[0], attribution_id: target.id },
    });

    expect(await getAttributionIds()).toEqual([target.id]);
  });

  test('deleting all values and inserting new ones in one request keeps the attribution', async () => {
    const { id } = await insertAttribution(ids.lots[0], [
      ids.repeatable,
      ids.repeatable,
    ]);

    await postOrFail({
      query: /* GraphQL */ `
        mutation EditAttribution(
          $id: Int!
          $values: [attribution_values_insert_input!]!
        ) {
          delete_attribution_values(where: { attribution_id: { _eq: $id } }) {
            affected_rows
          }
          insert_attribution_values(objects: $values) {
            affected_rows
          }
        }
      `,
      variables: {
        id,
        values: [
          {
            attribution_id: id,
            attribute_id: ids.repeatable,
            text_value: 'New',
          },
        ],
      },
    });

    expect(await getAttributionIds()).toEqual([id]);
  });
});

describe('insert', () => {
  test('an attribution without values is refused and nothing is saved', async () => {
    const resp = await post({
      query: /* GraphQL */ `
        mutation InsertAttribution($object: attributions_insert_input!) {
          insert_attribution_forms_one(object: { name: "Form 2" }) {
            id
          }
          insert_attributions_one(object: $object) {
            id
          }
        }
      `,
      variables: { object: attributionInput(ids.lots[0], []) },
    });

    expect(resp.errors?.[0].extensions.internal.error.message).toBe(
      'An attribution needs at least one value. Insert the attribution and its attribution_values in the same request.',
    );
    expect(await getAttributionIds()).toEqual([]);
    const { data } = await postOrFail({
      query: /* GraphQL */ `
        query Forms {
          attribution_forms {
            id
          }
        }
      `,
    });
    expect(data.attribution_forms).toEqual([{ id: ids.form }]);
  });

  test('the second attribution of a request can replace the only value of the first', async () => {
    const { data } = await postOrFail({
      query: /* GraphQL */ `
        mutation InsertTwoAttributions(
          $first: attributions_insert_input!
          $second: attributions_insert_input!
        ) {
          first: insert_attributions_one(object: $first) {
            id
          }
          second: insert_attributions_one(object: $second) {
            id
          }
        }
      `,
      variables: {
        first: attributionInput(ids.lots[0], [ids.replace]),
        second: attributionInput(ids.lots[0], [ids.replace]),
      },
    });

    expect(await getAttributionIds()).toEqual([data.second.id]);
  });

  test('an attribution can be deleted in the request that inserts it', async () => {
    await postOrFail({
      query: /* GraphQL */ `
        mutation InsertAndDelete($object: attributions_insert_input!) {
          insert_attributions_one(object: $object) {
            id
          }
          delete_attributions(where: {}) {
            affected_rows
          }
        }
      `,
      variables: { object: attributionInput(ids.lots[0], []) },
    });

    expect(await getAttributionIds()).toEqual([]);
  });
});
