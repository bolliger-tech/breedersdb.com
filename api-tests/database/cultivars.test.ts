import { test, expect, afterEach, describe } from 'bun:test';
import { adminHeaders, post, postOrFail } from '../fetch';
import { insertVarietyCrossing, iso8601dateRegex } from '../utils';

const insertMutation = /* GraphQL */ `
  mutation InsertCultivar(
    $crossing_name: citext!
    $lot_name_segment: citext!
    $orchard_name: citext! = "Orchard 1"
    $name_segment: citext!
    $name_override: citext
    $acronym: citext
    $note: String
  ) {
    insert_crossings_one(
      object: {
        name: $crossing_name
        lots: {
          data: {
            name_segment: $lot_name_segment
            cultivars: {
              data: {
                name_segment: $name_segment
                name_override: $name_override
                acronym: $acronym
                note: $note
              }
            }
            orchard: { data: { name: $orchard_name } }
          }
        }
      }
    ) {
      id
      name
      lots {
        id
        name_segment
        cultivars {
          id
          label_id
          name_segment
          name_override
          full_name
          display_name
          acronym
          breeder
          note
          created
          modified
          is_variety
        }
      }
    }
  }
`;

const insertIntoLot = (columns: object) =>
  post({
    query: /* GraphQL */ `
      mutation InsertCultivar($columns: cultivars_insert_input!) {
        insert_cultivars_one(object: $columns) {
          id
          name_segment
          breeder
          display_name
          is_variety
        }
      }
    `,
    variables: { columns },
  });

const updateCultivar = (id: number, changes: object) =>
  post({
    query: /* GraphQL */ `
      mutation UpdateCultivar($id: Int!, $changes: cultivars_set_input!) {
        update_cultivars_by_pk(pk_columns: { id: $id }, _set: $changes) {
          name_segment
          acronym
          breeder
          display_name
          is_variety
        }
      }
    `,
    variables: { id, changes },
  });

afterEach(async () => {
  await postOrFail({
    query: /* GraphQL */ `
      mutation DeleteAllCultivars {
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
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
      acronym: 'TIAN',
      note: 'This is a note',
    },
  });

  const cultivar = resp.data.insert_crossings_one.lots[0].cultivars[0];

  expect(cultivar.id).toBeGreaterThan(0);
  expect(cultivar.label_id).toMatch(/^C\d{8}$/);
  expect(cultivar.name_segment).toBe('001');
  expect(cultivar.full_name).toBe('Abcd.24A.001');
  expect(cultivar.display_name).toBe('Abcd.24A.001');
  expect(cultivar.acronym).toBe('TIAN');
  expect(cultivar.breeder).toBeNull();
  expect(cultivar.note).toBe('This is a note');
  expect(cultivar.created).toMatch(iso8601dateRegex);
  expect(cultivar.modified).toEqual(cultivar.created);
  expect(cultivar.is_variety).toBe(false);
});

test('label_id is C followed by the id zero-filled to 8 digits', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
    },
  });

  const { id, label_id } = resp.data.insert_crossings_one.lots[0].cultivars[0];
  expect(label_id).toBe(`C${String(id).padStart(8, '0')}`);
});

test('label_id cannot be inserted', async () => {
  const resp = await post({
    query: /* GraphQL */ `
      mutation InsertCultivar {
        insert_cultivars_one(
          object: { label_id: "C00000001", name_override: "Abcd" }
        ) {
          id
        }
      }
    `,
  });

  expect(resp.errors[0].message).toEqual(
    "field 'label_id' not found in type: 'cultivars_insert_input'",
  );
});

test('label_id cannot be updated', async () => {
  const resp1 = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
    },
  });

  const resp = await post({
    query: /* GraphQL */ `
      mutation UpdateCultivar($id: Int!) {
        update_cultivars_by_pk(
          pk_columns: { id: $id }
          _set: { label_id: "C00000001" }
        ) {
          id
        }
      }
    `,
    variables: { id: resp1.data.insert_crossings_one.lots[0].cultivars[0].id },
  });

  expect(resp.errors[0].message).toEqual(
    "field 'label_id' not found in type: 'cultivars_set_input'",
  );
});

test('filtering by label_id is case-insensitive', async () => {
  const resp1 = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
    },
  });

  const { id, label_id } = resp1.data.insert_crossings_one.lots[0].cultivars[0];

  const resp = await postOrFail({
    query: /* GraphQL */ `
      query CultivarByLabelId($label_id: citext!) {
        cultivars(where: { label_id: { _eq: $label_id } }) {
          id
        }
      }
    `,
    variables: { label_id: label_id.toLowerCase() },
  });

  expect(resp.data.cultivars).toEqual([{ id }]);
});

test('name is unique', async () => {
  const lot = await postOrFail({
    query: /* GraphQL */ `
      mutation InsertLot($lot_name_segment: citext!, $crossing_name: citext!) {
        insert_lots_one(
          object: {
            name_segment: $lot_name_segment
            orchard: { data: { name: "Orchard 2" } }
            crossing: { data: { name: $crossing_name } }
          }
        ) {
          id
        }
      }
    `,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
    },
  });
  const resp1 = await postOrFail({
    query: /* GraphQL */ `
      mutation InsertCultivar($lot_id: Int!, $name_segment: citext!) {
        insert_cultivars_one(
          object: { name_segment: $name_segment, lot_id: $lot_id }
        ) {
          id
        }
      }
    `,
    variables: {
      lot_id: lot.data.insert_lots_one.id,
      name_segment: '001',
    },
  });
  const resp2 = await post({
    query: /* GraphQL */ `
      mutation InsertCultivar($lot_id: Int!, $name_segment: citext!) {
        insert_cultivars_one(
          object: { name_segment: $name_segment, lot_id: $lot_id }
        ) {
          id
        }
      }
    `,
    variables: {
      lot_id: lot.data.insert_lots_one.id,
      name_segment: '001',
    },
  });

  expect(resp1.data.insert_cultivars_one.id).toBeGreaterThan(0);
  expect(resp2.errors[0].message).toMatch(/Uniqueness violation/);
});

test('name_segment is required', async () => {
  const resp = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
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
      lot_name_segment: '24A',
      name_segment: '001',
    },
  });

  const updated = await post({
    query: /* GraphQL */ `
      mutation UpdateCrossing($id: Int!, $name: citext!) {
        update_crossings_by_pk(pk_columns: { id: $id }, _set: { name: $name }) {
          id
          lots {
            id
            cultivars {
              id
              full_name
            }
          }
        }
      }
    `,
    variables: {
      id: resp.data.insert_crossings_one.id,
      name: 'Efgh',
    },
  });

  expect(
    updated.data.update_crossings_by_pk.lots[0].cultivars[0].full_name,
  ).toBe('Efgh.24A.001');
});

test('updated full_name lot', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
    },
  });

  const updated = await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateLot($id: Int!, $name_segment: citext!) {
        update_lots_by_pk(
          pk_columns: { id: $id }
          _set: { name_segment: $name_segment }
        ) {
          id
          cultivars {
            id
            full_name
          }
        }
      }
    `,
    variables: {
      id: resp.data.insert_crossings_one.lots[0].id,
      name_segment: '24Z',
    },
  });

  expect(updated.data.update_lots_by_pk.cultivars[0].full_name).toBe(
    'Abcd.24Z.001',
  );
});

test('updated full_name cultivar', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
    },
  });

  const updated = await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateCultivar($id: Int!, $name_segment: citext!) {
        update_cultivars_by_pk(
          pk_columns: { id: $id }
          _set: { name_segment: $name_segment }
        ) {
          id
          full_name
        }
      }
    `,
    variables: {
      id: resp.data.insert_crossings_one.lots[0].cultivars[0].id,
      name_segment: '999',
    },
  });

  expect(updated.data.update_cultivars_by_pk.full_name).toBe('Abcd.24A.999');
});

test('display_name contains full_name', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
    },
  });

  const cultivar = resp.data.insert_crossings_one.lots[0].cultivars[0];

  expect(cultivar.full_name).toBe('Abcd.24A.001');
  expect(cultivar.display_name).toBe('Abcd.24A.001');
  expect(cultivar.name_override).toBe(null);
});

test('display_name contains name_override', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
      name_override: 'Jonagold',
    },
  });

  const cultivar = resp.data.insert_crossings_one.lots[0].cultivars[0];

  expect(cultivar.full_name).toBe('Abcd.24A.001');
  expect(cultivar.display_name).toBe('Jonagold');
  expect(cultivar.name_override).toBe('Jonagold');
});

test('display_name is updated when lot display_name is updated', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
    },
  });

  const updated = await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateLot($id: Int!, $name_segment: citext!) {
        update_lots_by_pk(
          pk_columns: { id: $id }
          _set: { name_segment: $name_segment }
        ) {
          id
          cultivars {
            id
            display_name
          }
        }
      }
    `,
    variables: {
      id: resp.data.insert_crossings_one.lots[0].id,
      name_segment: '24Z',
    },
  });

  expect(updated.data.update_lots_by_pk.cultivars[0].display_name).toBe(
    'Abcd.24Z.001',
  );
});

test('modified', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
    },
  });

  const updated = await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateCultivar($id: Int!, $name_segment: citext) {
        update_cultivars_by_pk(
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
      id: resp.data.insert_crossings_one.lots[0].cultivars[0].id,
      name_segment: '999',
    },
  });

  expect(
    new Date(updated.data.update_cultivars_by_pk.modified).getTime(),
  ).toBeGreaterThan(
    new Date(
      resp.data.insert_crossings_one.lots[0].cultivars[0].modified,
    ).getTime(),
  );
});

test('updating is_variety on crossings updates it on lots and cultivars', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
      name_override: 'Gala',
    },
  });

  const setIsVariety = (is_variety: boolean) =>
    postOrFail(
      {
        query: /* GraphQL */ `
          mutation UpdateCrossing($id: Int!, $is_variety: Boolean!) {
            update_crossings_by_pk(
              pk_columns: { id: $id }
              _set: { is_variety: $is_variety }
            ) {
              lots {
                is_variety
                cultivars {
                  is_variety
                }
              }
            }
          }
        `,
        variables: { id: resp.data.insert_crossings_one.id, is_variety },
      },
      adminHeaders,
    );

  const variety = await setIsVariety(true);
  expect(variety.data.update_crossings_by_pk.lots).toEqual([
    { is_variety: true, cultivars: [{ is_variety: true }] },
  ]);

  const breeders = await setIsVariety(false);
  expect(breeders.data.update_crossings_by_pk.lots).toEqual([
    { is_variety: false, cultivars: [{ is_variety: false }] },
  ]);
});

test('direct updates on is_variety are impossible', async () => {
  const notVariety = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
    },
  });

  const updated = await post({
    query: /* GraphQL */ `
      mutation UpdateCultivar($id: Int!) {
        update_cultivars_by_pk(
          pk_columns: { id: $id }
          _set: { is_variety: true }
        ) {
          id
          is_variety
        }
      }
    `,
    variables: {
      id: notVariety.data.insert_crossings_one.lots[0].cultivars[0].id,
    },
  });

  expect(updated.errors[0].message).toEqual(
    "field 'is_variety' not found in type: 'cultivars_set_input'",
  );
});

test('direct inserts of is_variety are impossible', async () => {
  const notVariety = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
    },
  });

  const inserted = await post({
    query: /* GraphQL */ `
      mutation InsertCultivar($lot_id: Int!) {
        insert_cultivars_one(
          object: { lot_id: $lot_id, name_segment: "000", is_variety: true }
        ) {
          id
          is_variety
        }
      }
    `,
    variables: {
      lot_id: notVariety.data.insert_crossings_one.lots[0].id,
    },
  });

  expect(inserted.errors[0].message).toEqual(
    "field 'is_variety' not found in type: 'cultivars_insert_input'",
  );
});

test('acronym is unique', async () => {
  await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
      acronym: 'Acronym',
    },
  });
  const resp2 = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'Cross2',
      lot_name_segment: '24Z',
      name_segment: '999',
      acronym: 'acronym',
    },
  });

  expect(resp2.errors[0].message).toMatch(/Uniqueness violation/);
});

test('acronym constraints: no spaces', async () => {
  const resp = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
      acronym: 'A C',
    },
  });

  expect(resp.errors[0].message).toContain('Check constraint violation.');
});

test('acronym constraints: no dots', async () => {
  const resp = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
      acronym: 'A.C',
    },
  });

  expect(resp.errors[0].message).toContain('Check constraint violation.');
});

test('acronym constraints: max 8 chars', async () => {
  const resp = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
      acronym: '123456789',
    },
  });

  expect(resp.errors[0].message).toContain('Check constraint violation.');
});

test('cultivar name_override cannot conflict with existing crossing name', async () => {
  // First create a crossing
  await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'ExistCr2',
      lot_name_segment: '24A',
      name_segment: '001',
    },
  });

  // Try to create a cultivar with name_override that conflicts with crossing name
  const resp = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'DiffCr4',
      lot_name_segment: '24B',
      orchard_name: 'Orchard 2',
      name_segment: '002',
      name_override: 'ExistCr2',
    },
  });

  expect(resp.errors[0].extensions.internal.error.message).toMatch(
    /name_override ExistCr2 conflicts with existing crossing name/,
  );
});

test('cultivar name_override cannot conflict with existing lot name_override', async () => {
  // First create a lot with name_override
  await postOrFail({
    query: `
      mutation InsertLotWithNameOverride {
        insert_lots_one(
          object: {
            name_segment: "24A"
            name_override: "LotOvr2"
            orchard: { data: { name: "TestOrch" } }
            crossing: { data: { name: "TestCr6" } }
          }
        ) {
          id
        }
      }
    `,
  });

  // Try to create a cultivar with the same name_override
  const resp = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'DiffCr5',
      lot_name_segment: '24B',
      orchard_name: 'Orchard 2',
      name_segment: '001',
      name_override: 'LotOvr2',
    },
  });

  expect(resp.errors[0].extensions.internal.error.message).toMatch(
    /name_override LotOvr2 conflicts with existing lot name_override/,
  );
});

test('cultivar name_override cannot conflict with existing plant group name_override', async () => {
  // First create a plant group with name_override
  await postOrFail({
    query: `
      mutation InsertPlantGroupWithNameOverride {
        insert_plant_groups_one(
          object: {
            name_segment: "A"
            name_override: "GroupOvr2"
            cultivar: {
              data: {
                name_segment: "001"
                lot: {
                  data: {
                    name_segment: "24A"
                    orchard: { data: { name: "TestOrch" } }
                    crossing: { data: { name: "TestCr7" } }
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

  // Try to create a cultivar with the same name_override
  const resp = await post({
    query: insertMutation,
    variables: {
      crossing_name: 'DiffCr6',
      lot_name_segment: '24B',
      orchard_name: 'Orchard 2',
      name_segment: '001',
      name_override: 'GroupOvr2',
    },
  });

  expect(resp.errors[0].extensions.internal.error.message).toMatch(
    /name_override GroupOvr2 conflicts with existing plant group name_override/,
  );
});

test('cultivar name_override trims whitespace and converts empty strings to null', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'TestCr8',
      lot_name_segment: '24A',
      name_segment: '001',
      name_override: '  \t\n  ',
    },
  });

  expect(
    resp.data.insert_crossings_one.lots[0].cultivars[0].name_override,
  ).toBeNull();
});

test('cultivar name_override can be updated without conflicts', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'TestCr9',
      lot_name_segment: '24A',
      name_segment: '001',
      name_override: 'OrigOvr2',
    },
  });

  const updated = await postOrFail({
    query: `
      mutation UpdateCultivar($id: Int!, $name_override: citext) {
        update_cultivars_by_pk(
          pk_columns: { id: $id }
          _set: { name_override: $name_override }
        ) {
          id
          name_override
        }
      }
    `,
    variables: {
      id: resp.data.insert_crossings_one.lots[0].cultivars[0].id,
      name_override: 'UpdOvr2',
    },
  });

  expect(updated.data.update_cultivars_by_pk.name_override).toBe('UpdOvr2');
});

test('whitespace around the name_segment is not part of the names', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: ' 24A ',
      name_segment: ' \t001\n ',
    },
  });
  const cultivar = resp.data.insert_crossings_one.lots[0].cultivars[0];
  expect(cultivar).toMatchObject({
    name_segment: '001',
    full_name: 'Abcd.24A.001',
    display_name: 'Abcd.24A.001',
  });

  const updated = await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateCultivar($id: Int!, $name_segment: citext!) {
        update_cultivars_by_pk(
          pk_columns: { id: $id }
          _set: { name_segment: $name_segment }
        ) {
          name_segment
          full_name
          display_name
        }
      }
    `,
    variables: { id: cultivar.id, name_segment: ' \t002\n ' },
  });
  expect(updated.data.update_cultivars_by_pk).toEqual({
    name_segment: '002',
    full_name: 'Abcd.24A.002',
    display_name: 'Abcd.24A.002',
  });
});

test('updating the cultivar name_override to whitespace sets it to null', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      crossing_name: 'Abcd',
      lot_name_segment: '24A',
      name_segment: '001',
      name_override: 'Override',
    },
  });

  const updated = await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateCultivar($id: Int!) {
        update_cultivars_by_pk(
          pk_columns: { id: $id }
          _set: { name_override: "  " }
        ) {
          name_override
          display_name
        }
      }
    `,
    variables: { id: resp.data.insert_crossings_one.lots[0].cultivars[0].id },
  });

  expect(updated.data.update_cultivars_by_pk).toEqual({
    name_override: null,
    display_name: 'Abcd.24A.001',
  });
});

describe('allowed characters', () => {
  const insertBreedersCultivar = (columns: object) =>
    post({
      query: insertMutation,
      variables: {
        crossing_name: 'Abcd',
        lot_name_segment: '24A',
        name_segment: '001',
        ...columns,
      },
    });

  const insertVariety = async (name_segment: string) => {
    const { lot_id } = await insertVarietyCrossing();
    return insertIntoLot({ lot_id, name_segment, name_override: 'Gala' });
  };

  const updateBreedersCultivar = async (changes: object) => {
    const { data } = await insertBreedersCultivar({ name_segment: '999' });
    return updateCultivar(
      data.insert_crossings_one.lots[0].cultivars[0].id,
      changes,
    );
  };

  test.each(['gala', '1', '0001', '٠٠١'])(
    "refuses the name_segment %s for a breeder's cultivar",
    async (name_segment) => {
      const inserted = await insertBreedersCultivar({ name_segment });
      expect(inserted.errors?.[0].message).toContain(
        'cultivars_name_segment_check',
      );

      const updated = await updateBreedersCultivar({ name_segment });
      expect(updated.errors?.[0].message).toContain(
        'cultivars_name_segment_check',
      );
    },
  );

  test("accepts the name_segment 001 for a breeder's cultivar on update", async () => {
    const { data } = await updateBreedersCultivar({ name_segment: '001' });
    expect(data.update_cultivars_by_pk.name_segment).toBe('001');
  });

  test.each(['gala', 'Müller-1', 'a_b'])(
    'accepts the name_segment %s for a variety',
    async (name_segment) => {
      const { data } = await insertVariety(name_segment);
      expect(data.insert_cultivars_one.name_segment).toBe(name_segment);
    },
  );

  test('refuses non-ASCII digits in the name_segment of a variety', async () => {
    const { errors } = await insertVariety('x٣');
    expect(errors?.[0].message).toContain('cultivars_name_segment_check');
  });

  test("a variety that moves into the lot of a breeder's crossing needs 3 digits", async () => {
    const variety = await insertVariety('gala');
    const { id } = variety.data.insert_cultivars_one;
    const breeders = await insertBreedersCultivar({});
    const lot_id = breeders.data.insert_crossings_one.lots[0].id;

    const refused = await updateCultivar(id, { lot_id });
    expect(refused.errors?.[0].message).toContain(
      'cultivars_name_segment_check',
    );

    const accepted = await updateCultivar(id, { lot_id, name_segment: '002' });
    expect(accepted.data.update_cultivars_by_pk).toMatchObject({
      name_segment: '002',
      is_variety: false,
    });
  });

  test("a crossing can't stop being a variety if the name_segment of a cultivar isn't 3 digits", async () => {
    const { crossing_id, lot_id } = await insertVarietyCrossing();
    await insertIntoLot({
      lot_id,
      name_segment: 'gala',
      name_override: 'Gala',
    });

    const { errors } = await post(
      {
        query: /* GraphQL */ `
          mutation UpdateCrossing($id: Int!) {
            update_crossings_by_pk(
              pk_columns: { id: $id }
              _set: { is_variety: false }
            ) {
              id
            }
          }
        `,
        variables: { id: crossing_id },
      },
      adminHeaders,
    );

    expect(errors?.[0].message).toContain('cultivars_name_segment_check');
  });

  test('refuses non-ASCII digits in the acronym', async () => {
    const inserted = await insertBreedersCultivar({ acronym: 'x٣' });
    expect(inserted.errors?.[0].message).toContain('cultivars_acronym_check');

    const updated = await updateBreedersCultivar({ acronym: 'x٣' });
    expect(updated.errors?.[0].message).toContain('cultivars_acronym_check');
  });

  test('insert accepts non-ASCII letters, dash and underscore in the acronym', async () => {
    const { data } = await insertBreedersCultivar({ acronym: 'Äé_-1' });
    expect(data.insert_crossings_one.lots[0].cultivars[0].acronym).toBe(
      'Äé_-1',
    );
  });

  test('update accepts non-ASCII letters, dash and underscore in the acronym', async () => {
    const { data } = await updateBreedersCultivar({ acronym: 'Äé_-1' });
    expect(data.update_cultivars_by_pk.acronym).toBe('Äé_-1');
  });
});

describe('rules for varieties', () => {
  const insertBreedersCultivar = async () => {
    const { data } = await postOrFail({
      query: insertMutation,
      variables: {
        crossing_name: 'Abcd',
        lot_name_segment: '24A',
        name_segment: '001',
      },
    });
    const lot = data.insert_crossings_one.lots[0];
    return { id: lot.cultivars[0].id, lot_id: lot.id };
  };

  const insertVariety = async (columns: object) => {
    const { lot_id } = await insertVarietyCrossing();
    return insertIntoLot({ lot_id, name_segment: 'gala', ...columns });
  };

  test.each([null, '  '])(
    'refuses a variety with the name_override %p',
    async (name_override) => {
      const { errors } = await insertVariety({ name_override });
      expect(errors?.[0].message).toContain(
        'cultivars_variety_name_override_check',
      );
    },
  );

  test("can't remove the name_override of a variety", async () => {
    const { data } = await insertVariety({ name_override: 'Gala' });
    expect(data.insert_cultivars_one).toMatchObject({
      display_name: 'Gala',
      is_variety: true,
    });
    const { id } = data.insert_cultivars_one;

    const refused = await updateCultivar(id, { name_override: null });
    expect(refused.errors?.[0].message).toContain(
      'cultivars_variety_name_override_check',
    );

    const accepted = await updateCultivar(id, { name_override: 'Royal Gala' });
    expect(accepted.data.update_cultivars_by_pk.display_name).toBe(
      'Royal Gala',
    );
  });

  test("refuses a breeder for a breeder's cultivar", async () => {
    const { id, lot_id } = await insertBreedersCultivar();

    const inserted = await insertIntoLot({
      lot_id,
      name_segment: '002',
      breeder: 'Poma Culta',
    });
    expect(inserted.errors?.[0].message).toContain(
      'cultivars_variety_breeder_check',
    );

    const updated = await updateCultivar(id, { breeder: 'Poma Culta' });
    expect(updated.errors?.[0].message).toContain(
      'cultivars_variety_breeder_check',
    );
  });

  test('accepts a breeder for a variety', async () => {
    const inserted = await insertVariety({
      name_override: 'Gala',
      breeder: 'Poma Culta',
    });
    expect(inserted.data.insert_cultivars_one.breeder).toBe('Poma Culta');

    const updated = await updateCultivar(
      inserted.data.insert_cultivars_one.id,
      { breeder: 'J. H. Kidd' },
    );
    expect(updated.data.update_cultivars_by_pk.breeder).toBe('J. H. Kidd');
  });

  test("a variety that moves into the lot of a breeding crossing can't keep its breeder", async () => {
    const variety = await insertVariety({
      name_override: 'Gala',
      breeder: 'J. H. Kidd',
    });
    const { id } = variety.data.insert_cultivars_one;
    const { lot_id } = await insertBreedersCultivar();

    const refused = await updateCultivar(id, { lot_id, name_segment: '002' });
    expect(refused.errors?.[0].message).toContain(
      'cultivars_variety_breeder_check',
    );

    const accepted = await updateCultivar(id, {
      lot_id,
      name_segment: '002',
      breeder: null,
    });
    expect(accepted.data.update_cultivars_by_pk).toMatchObject({
      name_segment: '002',
      breeder: null,
      is_variety: false,
    });
  });

  test("a breeder's cultivar that moves into the lot of a variety crossing needs a name_override", async () => {
    const { id } = await insertBreedersCultivar();
    const { lot_id } = await insertVarietyCrossing();

    const refused = await updateCultivar(id, { lot_id });
    expect(refused.errors?.[0].message).toContain(
      'cultivars_variety_name_override_check',
    );

    const accepted = await updateCultivar(id, {
      lot_id,
      name_override: 'Gala',
    });
    expect(accepted.data.update_cultivars_by_pk).toMatchObject({
      display_name: 'Gala',
      is_variety: true,
    });
  });
});
