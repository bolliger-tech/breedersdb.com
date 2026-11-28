import { test, expect, afterEach } from 'bun:test';
import { post } from '../fetch';
import { iso8601dateRegex } from '../utils';

const insertMutation = /* GraphQL */ `
  mutation InsertPlantRow(
    $name: citext
    $orchard_name: citext
    $note: String
    $date_created: date
    $date_eliminated: date
  ) {
    insert_plant_rows_one(
      object: {
        name: $name
        orchard: { data: { name: $orchard_name } }
        note: $note
        date_created: $date_created
        date_eliminated: $date_eliminated
      }
    ) {
      id
      label_id
      name
      orchard {
        name
      }
      note
      date_created
      date_eliminated
      disabled
      created
      modified
    }
  }
`;

afterEach(async () => {
  await post({
    query: /* GraphQL */ `
      mutation DeleteAllPlantRows {
        delete_plant_rows(where: {}) {
          affected_rows
        }
        delete_orchards(where: {}) {
          affected_rows
        }
      }
    `,
  });
});

async function insertPlantRow() {
  return await post({
    query: insertMutation,
    variables: { name: 'Row 1', orchard_name: 'Orchard 1' },
  });
}

test('insert', async () => {
  const resp = await post({
    query: insertMutation,
    variables: {
      name: 'Row 1',
      orchard_name: 'Orchard 1',
      note: 'Note 1',
      date_created: '2021-01-01',
      date_eliminated: '2021-01-02',
    },
  });

  expect(resp.data.insert_plant_rows_one.id).toBeGreaterThan(0);
  expect(resp.data.insert_plant_rows_one.label_id).toMatch(/^R\d{8}$/);
  expect(resp.data.insert_plant_rows_one.name).toBe('Row 1');
  expect(resp.data.insert_plant_rows_one.orchard.name).toBe('Orchard 1');
  expect(resp.data.insert_plant_rows_one.note).toBe('Note 1');
  expect(resp.data.insert_plant_rows_one.date_created).toBe('2021-01-01');
  expect(resp.data.insert_plant_rows_one.date_eliminated).toBe('2021-01-02');
  expect(resp.data.insert_plant_rows_one.disabled).toBe(true);
  expect(resp.data.insert_plant_rows_one.created).toMatch(iso8601dateRegex);
  expect(resp.data.insert_plant_rows_one.modified).toEqual(
    resp.data.insert_plant_rows_one.created,
  );
});

test('label_id is R followed by the id zero-filled to 8 digits', async () => {
  const resp = await insertPlantRow();

  const { id, label_id } = resp.data.insert_plant_rows_one;
  expect(label_id).toBe(`R${String(id).padStart(8, '0')}`);
});

test('label_id cannot be inserted', async () => {
  const resp = await post({
    query: /* GraphQL */ `
      mutation InsertPlantRow {
        insert_plant_rows_one(
          object: { label_id: "R00000001", name: "Row 1" }
        ) {
          id
        }
      }
    `,
  });

  expect(resp.errors[0].message).toEqual(
    "field 'label_id' not found in type: 'plant_rows_insert_input'",
  );
});

test('label_id cannot be updated', async () => {
  const resp1 = await insertPlantRow();

  const resp = await post({
    query: /* GraphQL */ `
      mutation UpdatePlantRow($id: Int!) {
        update_plant_rows_by_pk(
          pk_columns: { id: $id }
          _set: { label_id: "R00000001" }
        ) {
          id
        }
      }
    `,
    variables: { id: resp1.data.insert_plant_rows_one.id },
  });

  expect(resp.errors[0].message).toEqual(
    "field 'label_id' not found in type: 'plant_rows_set_input'",
  );
});

test('filtering by label_id is case-insensitive', async () => {
  const resp1 = await insertPlantRow();

  const { id, label_id } = resp1.data.insert_plant_rows_one;

  const resp = await post({
    query: /* GraphQL */ `
      query PlantRowsByLabelId($label_id: citext!) {
        plant_rows(where: { label_id: { _eq: $label_id } }) {
          id
        }
      }
    `,
    variables: { label_id: label_id.toLowerCase() },
  });

  expect(resp.data.plant_rows).toEqual([{ id }]);
});

test('name is unique in orchard', async () => {
  const orchard = await post({
    query: /* GraphQL */ `
      mutation InsertOrchard($name: citext) {
        insert_orchards_one(object: { name: $name }) {
          id
          name
        }
      }
    `,
    variables: { name: 'Orchard 1' },
  });
  const resp1 = await post({
    query: /* GraphQL */ `
      mutation InsertPlantRow($name: citext, $orchard_id: Int) {
        insert_plant_rows_one(
          object: { name: $name, orchard_id: $orchard_id }
        ) {
          id
        }
      }
    `,
    variables: {
      name: 'Row 1',
      orchard_id: orchard.data.insert_orchards_one.id,
    },
  });
  const resp2 = await post({
    query: /* GraphQL */ `
      mutation InsertPlantRow($name: citext, $orchard_id: Int) {
        insert_plant_rows_one(
          object: { name: $name, orchard_id: $orchard_id }
        ) {
          id
        }
      }
    `,
    variables: {
      name: 'row 1',
      orchard_id: orchard.data.insert_orchards_one.id,
    },
  });

  expect(resp1.data.insert_plant_rows_one.id).toBeGreaterThan(0);
  expect(resp2.errors[0].message).toMatch(/Uniqueness violation/);
});

test('name is not globally unique', async () => {
  const resp1 = await post({
    query: insertMutation,
    variables: {
      name: 'Row 1',
      orchard_name: 'Orchard 1',
    },
  });
  const resp2 = await post({
    query: insertMutation,
    variables: {
      name: 'Row 1',
      orchard_name: 'Orchard 2',
    },
  });
  expect(resp1.data.insert_plant_rows_one.id).toBeGreaterThan(0);
  expect(resp2.data.insert_plant_rows_one.id).toBeGreaterThan(0);
});

test('name is required', async () => {
  const resp = await post({
    query: insertMutation,
    variables: {
      name: '',
      orchard_name: 'Orchard 1',
    },
  });

  expect(resp.errors[0].message).toMatch(/Check constraint violation/);
});

test('date_eliminated sets disabled', async () => {
  const resp = await post({
    query: insertMutation,
    variables: {
      name: 'Row 1',
      orchard_name: 'Orchard 1',
      date_eliminated: '2021-01-02',
    },
  });

  expect(resp.data.insert_plant_rows_one.disabled).toBe(true);
});

test('removal of date_eliminated unsets disabled', async () => {
  const resp = await post({
    query: insertMutation,
    variables: {
      name: 'Row 1',
      orchard_name: 'Orchard 1',
      date_eliminated: '2021-01-02',
    },
  });

  const updated = await post({
    query: /* GraphQL */ `
      mutation UpdatePlantRow($id: Int!, $date_eliminated: date) {
        update_plant_rows_by_pk(
          pk_columns: { id: $id }
          _set: { date_eliminated: $date_eliminated }
        ) {
          id
          disabled
        }
      }
    `,
    variables: {
      id: resp.data.insert_plant_rows_one.id,
      date_eliminated: null,
    },
  });

  expect(updated.data.update_plant_rows_by_pk.disabled).toBe(false);
});

test('modified', async () => {
  const resp = await post({
    query: insertMutation,
    variables: {
      name: 'Row 1',
      orchard_name: 'Orchard 2',
    },
  });

  const updated = await post({
    query: /* GraphQL */ `
      mutation UpdatePlantRow($id: Int!, $name: citext) {
        update_plant_rows_by_pk(
          pk_columns: { id: $id }
          _set: { name: $name }
        ) {
          id
          name
          modified
        }
      }
    `,
    variables: { id: resp.data.insert_plant_rows_one.id, name: 'Row 999' },
  });

  expect(
    new Date(updated.data.update_plant_rows_by_pk.modified).getTime(),
  ).toBeGreaterThan(
    new Date(resp.data.insert_plant_rows_one.modified).getTime(),
  );
});
