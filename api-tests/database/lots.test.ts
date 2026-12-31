import { test, expect, afterEach, describe } from 'bun:test';
import { post, postOrFail } from '../fetch';
import { insertVarietyCrossing, iso8601dateRegex } from '../utils';

const insertMutation = /* GraphQL */ `
  mutation InsertLot(
    $crossing_name: citext
    $name_segment: citext
    $name_override: citext
    $date_sowed: date
    $numb_seeds_sowed: Int
    $numb_seedlings_grown: Int
    $seed_tray: String
    $date_planted: date
    $numb_seedlings_planted: Int
    $plot: String
    $orchard_name: citext
    $note: String
  ) {
    insert_crossings_one(
      object: {
        name: $crossing_name
        lots: {
          data: {
            name_segment: $name_segment
            name_override: $name_override
            date_sowed: $date_sowed
            numb_seeds_sowed: $numb_seeds_sowed
            numb_seedlings_grown: $numb_seedlings_grown
            seed_tray: $seed_tray
            date_planted: $date_planted
            numb_seedlings_planted: $numb_seedlings_planted
            plot: $plot
            orchard: { data: { name: $orchard_name } }
            note: $note
          }
        }
      }
    ) {
      id
      name
      lots {
        id
        label_id
        name_segment
        full_name
        name_override
        display_name
        date_sowed
        numb_seeds_sowed
        numb_seedlings_grown
        seed_tray
        date_planted
        numb_seedlings_planted
        plot
        note
        created
        modified
        is_variety
        orchard_id
      }
    }
  }
`;

afterEach(async () => {
  await postOrFail({
    query: /* GraphQL */ `
      mutation DeleteAllLots {
        delete_plant_groups(where: {}) {
          affected_rows
        }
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

test('insert', async () => {
  const date = '2024-03-21';
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      name_segment: '24A',
      date_sowed: date,
      numb_seeds_sowed: 100,
      numb_seedlings_grown: 90,
      seed_tray: 'A1',
      date_planted: date,
      numb_seedlings_planted: 80,
      plot: 'Plot1',
      orchard_name: 'Orchard1',
      note: 'This is a note',
    },
  });

  expect(resp.data.insert_crossings_one.lots[0].id).toBeGreaterThan(0);
  expect(resp.data.insert_crossings_one.lots[0].label_id).toMatch(/^L\d{8}$/);
  expect(resp.data.insert_crossings_one.lots[0].name_segment).toBe('24A');
  expect(resp.data.insert_crossings_one.lots[0].full_name).toBe('Abcd.24A');
  expect(resp.data.insert_crossings_one.lots[0].display_name).toBe('Abcd.24A');
  expect(resp.data.insert_crossings_one.lots[0].date_sowed).toBe(date);
  expect(resp.data.insert_crossings_one.lots[0].numb_seeds_sowed).toBe(100);
  expect(resp.data.insert_crossings_one.lots[0].numb_seedlings_grown).toBe(90);
  expect(resp.data.insert_crossings_one.lots[0].seed_tray).toBe('A1');
  expect(resp.data.insert_crossings_one.lots[0].date_planted).toBe(date);
  expect(resp.data.insert_crossings_one.lots[0].numb_seedlings_planted).toBe(
    80,
  );
  expect(resp.data.insert_crossings_one.lots[0].plot).toBe('Plot1');
  expect(resp.data.insert_crossings_one.lots[0].note).toBe('This is a note');
  expect(resp.data.insert_crossings_one.lots[0].created).toMatch(
    iso8601dateRegex,
  );
  expect(resp.data.insert_crossings_one.lots[0].modified).toEqual(
    resp.data.insert_crossings_one.lots[0].created,
  );
  expect(resp.data.insert_crossings_one.lots[0].is_variety).toBe(false);
});

test('label_id is L followed by the id zero-filled to 8 digits', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      name_segment: '24A',
      orchard_name: 'Orchard1',
    },
  });

  const { id, label_id } = resp.data.insert_crossings_one.lots[0];
  expect(label_id).toBe(`L${String(id).padStart(8, '0')}`);
});

test('label_id cannot be inserted', async () => {
  const resp = await post({
    query: /* GraphQL */ `
      mutation InsertLot {
        insert_lots_one(
          object: {
            label_id: "L00000001"
            name_segment: "24A"
            crossing: { data: { name: "Abcd" } }
            orchard: { data: { name: "Orchard1" } }
          }
        ) {
          id
        }
      }
    `,
  });

  expect(resp.errors[0].message).toEqual(
    "field 'label_id' not found in type: 'lots_insert_input'",
  );
});

test('label_id cannot be updated', async () => {
  const lot = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      name_segment: '24A',
      orchard_name: 'Orchard1',
    },
  });

  const resp = await post({
    query: /* GraphQL */ `
      mutation UpdateLot($id: Int!) {
        update_lots_by_pk(
          pk_columns: { id: $id }
          _set: { label_id: "L00000001" }
        ) {
          id
        }
      }
    `,
    variables: { id: lot.data.insert_crossings_one.lots[0].id },
  });

  expect(resp.errors[0].message).toEqual(
    "field 'label_id' not found in type: 'lots_set_input'",
  );
});

test('filtering by label_id is case-insensitive', async () => {
  const lot = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      name_segment: '24A',
      orchard_name: 'Orchard1',
    },
  });

  const { id, label_id } = lot.data.insert_crossings_one.lots[0];

  const resp = await postOrFail({
    query: /* GraphQL */ `
      query LotByLabelId($label_id: citext!) {
        lots(where: { label_id: { _eq: $label_id } }) {
          id
        }
      }
    `,
    variables: { label_id: label_id.toLowerCase() },
  });

  expect(resp.data.lots).toEqual([{ id }]);
});

test('crossing_name is unique', async () => {
  const resp1 = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      name_segment: '24A',
      orchard_name: 'Orchard 1',
    },
  });
  const resp2 = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'abcd',
      name_segment: '24A',
      orchard_name: 'Orchard 2',
    },
  });

  expect(resp1.data.insert_crossings_one.lots[0].id).toBeGreaterThan(0);
  expect(resp2.errors[0].message).toMatch(/Uniqueness violation/);
});

test('name_segment is required', async () => {
  const resp = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      orchard_name: 'Orchard1',
      name_segment: '',
    },
  });

  expect(resp.errors[0].message).toMatch(/Check constraint violation/);
});

test('updated full_name crossing', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      orchard_name: 'Orchard1',
      name_segment: '24A',
    },
  });

  const updated = await postOrFail({
    query: `mutation UpdateCrossing($id: Int!, $name: citext!) {
      update_crossings_by_pk(pk_columns: {id: $id}, _set: {name: $name}) {
        id
        lots {
          id
          full_name
        }
      }
    }`,
    variables: {
      id: resp.data.insert_crossings_one.id,
      name: 'Efgh',
    },
  });

  expect(updated.data.update_crossings_by_pk.lots[0].full_name).toBe(
    'Efgh.24A',
  );
});

test('updated full_name lot', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      orchard_name: 'Orchard1',
      name_segment: '24A',
    },
  });

  const updated = await postOrFail({
    query: `mutation UpdateLot($id: Int!, $name_segment: citext!) {
      update_lots_by_pk(pk_columns: {id: $id}, _set: {name_segment: $name_segment}) {
        id
        full_name
      }
    }`,
    variables: {
      id: resp.data.insert_crossings_one.lots[0].id,
      name_segment: '24Z',
    },
  });

  expect(updated.data.update_lots_by_pk.full_name).toBe('Abcd.24Z');
});

test('display_name contains full_name', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      name_segment: '24A',
      orchard_name: 'Orchard1',
    },
  });

  expect(resp.data.insert_crossings_one.lots[0].full_name).toBe('Abcd.24A');
  expect(resp.data.insert_crossings_one.lots[0].display_name).toBe('Abcd.24A');
  expect(resp.data.insert_crossings_one.lots[0].name_override).toBe(null);
});

test('display_name contains name_override', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      name_segment: '24A',
      name_override: 'The lot name',
      orchard_name: 'Orchard1',
    },
  });

  expect(resp.data.insert_crossings_one.lots[0].full_name).toBe('Abcd.24A');
  expect(resp.data.insert_crossings_one.lots[0].display_name).toBe(
    'The lot name',
  );
  expect(resp.data.insert_crossings_one.lots[0].display_name).toBe(
    'The lot name',
  );
});

test('modified', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      orchard_name: 'Orchard1',
      name_segment: '24A',
    },
  });

  const updated = await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateLot($id: Int!, $name_segment: citext) {
        update_lots_by_pk(
          pk_columns: { id: $id }
          _set: { name_segment: $name_segment }
        ) {
          id
          name_segment
          modified
        }
      }
    `,
    variables: {
      id: resp.data.insert_crossings_one.lots[0].id,
      name_segment: '24Z',
    },
  });

  expect(
    new Date(updated.data.update_lots_by_pk.modified).getTime(),
  ).toBeGreaterThan(
    new Date(resp.data.insert_crossings_one.lots[0].modified).getTime(),
  );
});

describe('changing the crossing_id', () => {
  const insertBreedingLot = async (crossing_name: string) => {
    const { data } = await postOrFail({
      query: insertMutation,
      variables: {
        crossing_name,
        orchard_name: `Orchard ${crossing_name}`,
        name_segment: '24A',
      },
    });
    const crossing = data.insert_crossings_one;
    return { crossing_id: crossing.id, lot_id: crossing.lots[0].id };
  };

  const moveLot = (id: number, crossing_id: number) =>
    post({
      query: /* GraphQL */ `
        mutation UpdateLot($id: Int!, $crossing_id: Int!) {
          update_lots_by_pk(
            pk_columns: { id: $id }
            _set: { crossing_id: $crossing_id, name_segment: "25B" }
          ) {
            crossing_id
            is_variety
          }
        }
      `,
      variables: { id, crossing_id },
    });

  test('refuses a move from a breeding crossing into a variety crossing', async () => {
    const breeding = await insertBreedingLot('Abcd');
    const variety = await insertVarietyCrossing();

    const { errors } = await moveLot(breeding.lot_id, variety.crossing_id);

    expect(errors?.[0].extensions.internal.error.message).toBe(
      'A lot cannot be moved between a breeding crossing and a variety crossing.',
    );
  });

  test('refuses a move from a variety crossing into a breeding crossing', async () => {
    const breeding = await insertBreedingLot('Abcd');
    const variety = await insertVarietyCrossing();

    const { errors } = await moveLot(variety.lot_id, breeding.crossing_id);

    expect(errors?.[0].extensions.internal.error.message).toBe(
      'A lot cannot be moved between a breeding crossing and a variety crossing.',
    );
  });

  test('accepts a move into another breeding crossing', async () => {
    const { lot_id } = await insertBreedingLot('Abcd');
    const { crossing_id } = await insertBreedingLot('Efgh');

    const { data } = await moveLot(lot_id, crossing_id);

    expect(data.update_lots_by_pk).toEqual({ crossing_id, is_variety: false });
  });
});

test('direct updates on is_variety are impossible', async () => {
  const notVariety = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      orchard_name: 'Orchard1',
      name_segment: '24A',
    },
  });

  const updated = await post({
    query: /* GraphQL */ `
      mutation UpdateLot($id: Int!) {
        update_lots_by_pk(pk_columns: { id: $id }, _set: { is_variety: true }) {
          id
          is_variety
        }
      }
    `,
    variables: {
      id: notVariety.data.insert_crossings_one.lots[0].id,
    },
  });

  expect(updated.errors[0].message).toEqual(
    "field 'is_variety' not found in type: 'lots_set_input'",
  );
});

test('direct inserts of is_variety are impossible', async () => {
  const notVariety = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      orchard_name: 'Orchard1',
      name_segment: '24A',
    },
  });

  const inserted = await post({
    query: /* GraphQL */ `
      mutation InsertLot($crossing_id: Int!, $orchard_id: Int!) {
        insert_lots_one(
          object: {
            crossing_id: $crossing_id
            orchard_id: $orchard_id
            name_segment: "000"
            is_variety: true
          }
        ) {
          id
          is_variety
        }
      }
    `,
    variables: {
      crossing_id: notVariety.data.insert_crossings_one.id,
      orchard_id: notVariety.data.insert_crossings_one.lots[0].orchard_id,
    },
  });

  expect(inserted.errors[0].message).toEqual(
    "field 'is_variety' not found in type: 'lots_insert_input'",
  );
});

test('lot name_override cannot conflict with existing crossing name', async () => {
  // First create a crossing
  await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'ExistCr1',
      name_segment: '24A',
      orchard_name: 'Orchard1',
    },
  });

  // Try to create a lot with name_override that conflicts with crossing name
  const resp = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'DiffCr1',
      name_segment: '24B',
      name_override: 'ExistCr1',
      orchard_name: 'Orchard2',
    },
  });

  expect(resp.errors[0].extensions.internal.error.message).toMatch(
    /name_override ExistCr1 conflicts with existing crossing name/,
  );
});

test('lot name_override cannot conflict with existing cultivar name_override', async () => {
  // First create a cultivar with name_override
  await postOrFail({
    query: `
      mutation InsertCultivarWithNameOverride {
        insert_cultivars_one(
          object: {
            name_segment: "001"
            name_override: "CultiOvr1"
            lot: {
              data: {
                name_segment: "24A"
                orchard: { data: { name: "TestOrch" } }
                crossing: { data: { name: "TestCr1" } }
              }
            }
          }
        ) {
          id
        }
      }
    `,
  });

  // Try to create a lot with the same name_override
  const resp = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'DiffCr2',
      name_segment: '24B',
      name_override: 'CultiOvr1',
      orchard_name: 'Orchard2',
    },
  });

  expect(resp.errors[0].extensions.internal.error.message).toMatch(
    /name_override CultiOvr1 conflicts with existing cultivar name_override/,
  );
});

test('lot name_override cannot conflict with existing plant group name_override', async () => {
  // First create a plant group with name_override
  await postOrFail({
    query: `
      mutation InsertPlantGroupWithNameOverride {
        insert_plant_groups_one(
          object: {
            name_segment: "A"
            name_override: "GroupOvr1"
            cultivar: {
              data: {
                name_segment: "001"
                lot: {
                  data: {
                    name_segment: "24A"
                    orchard: { data: { name: "TestOrch" } }
                    crossing: { data: { name: "TestCr1" } }
                  }
                }
              }
            }
          }
        ) {
          id
        }
      }
    `,
  });

  // Try to create a lot with the same name_override
  const resp = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'DiffCr3',
      name_segment: '24B',
      name_override: 'GroupOvr1',
      orchard_name: 'Orchard2',
    },
  });

  expect(resp.errors[0].extensions.internal.error.message).toMatch(
    /name_override GroupOvr1 conflicts with existing plant group name_override/,
  );
});

test('lot name_override trims whitespace and converts empty strings to null', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'TestCr4',
      name_segment: '24A',
      name_override: '  \t\n  ',
      orchard_name: 'Orchard1',
    },
  });

  expect(resp.data.insert_crossings_one.lots[0].name_override).toBeNull();
});

test('lot name_override can be updated without conflicts', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'TestCr5',
      name_segment: '24A',
      name_override: 'OrigOvr',
      orchard_name: 'Orchard1',
    },
  });

  const updated = await postOrFail({
    query: `
      mutation UpdateLot($id: Int!, $name_override: citext) {
        update_lots_by_pk(
          pk_columns: { id: $id }
          _set: { name_override: $name_override }
        ) {
          id
          name_override
        }
      }
    `,
    variables: {
      id: resp.data.insert_crossings_one.lots[0].id,
      name_override: 'UpdOvr',
    },
  });

  expect(updated.data.update_lots_by_pk.name_override).toBe('UpdOvr');
});

test('whitespace around the name_segment is not part of the names', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      name_segment: ' \t24A\n ',
      orchard_name: 'Orchard1',
    },
  });
  const lot = resp.data.insert_crossings_one.lots[0];
  expect(lot).toMatchObject({
    name_segment: '24A',
    full_name: 'Abcd.24A',
    display_name: 'Abcd.24A',
  });

  const updated = await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateLot($id: Int!, $name_segment: citext!) {
        update_lots_by_pk(
          pk_columns: { id: $id }
          _set: { name_segment: $name_segment }
        ) {
          name_segment
          full_name
          display_name
        }
      }
    `,
    variables: { id: lot.id, name_segment: ' \t24B\n ' },
  });
  expect(updated.data.update_lots_by_pk).toEqual({
    name_segment: '24B',
    full_name: 'Abcd.24B',
    display_name: 'Abcd.24B',
  });
});

test('updating the lot name_override to whitespace sets it to null', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      name_segment: '24A',
      name_override: 'Override',
      orchard_name: 'Orchard1',
    },
  });

  const updated = await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateLot($id: Int!) {
        update_lots_by_pk(
          pk_columns: { id: $id }
          _set: { name_override: "  " }
        ) {
          name_override
          display_name
        }
      }
    `,
    variables: { id: resp.data.insert_crossings_one.lots[0].id },
  });

  expect(updated.data.update_lots_by_pk).toEqual({
    name_override: null,
    display_name: 'Abcd.24A',
  });
});

describe('name_segment', () => {
  const save = {
    insert: (name_segment: string) =>
      post({
        query: insertMutation,
        variables: {
          crossing_name: 'Abcd',
          orchard_name: 'Orchard1',
          name_segment,
        },
      }),
    update: async (name_segment: string) => {
      const inserted = await save.insert('24A');
      return post({
        query: /* GraphQL */ `
          mutation UpdateLot($id: Int!, $name_segment: citext!) {
            update_lots_by_pk(
              pk_columns: { id: $id }
              _set: { name_segment: $name_segment }
            ) {
              name_segment
            }
          }
        `,
        variables: {
          id: inserted.data.insert_crossings_one.lots[0].id,
          name_segment,
        },
      });
    },
  };

  test.each(['25a', '٢٥A'])('refuses %s', async (name_segment) => {
    const inserted = await save.insert(name_segment);
    expect(inserted.errors?.[0].message).toContain('lots_name_segment_check');

    const updated = await save.update(name_segment);
    expect(updated.errors?.[0].message).toContain('lots_name_segment_check');
  });

  test.each(['25A', '000'])('insert accepts %s', async (name_segment) => {
    const { data } = await save.insert(name_segment);
    expect(data.insert_crossings_one.lots[0].name_segment).toBe(name_segment);
  });

  test.each(['25A', '000'])('update accepts %s', async (name_segment) => {
    const { data } = await save.update(name_segment);
    expect(data.update_lots_by_pk.name_segment).toBe(name_segment);
  });
});
