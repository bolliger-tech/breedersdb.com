import { test, expect, afterEach } from 'bun:test';
import { post, postOrFail } from '../fetch';
import { iso8601dateRegex } from '../utils';

const insertMutation = /* GraphQL */ `
  mutation InsertCrossing(
    $name: citext
    $note: String
    $mother_cultivar_id: Int
    $father_cultivar_id: Int
  ) {
    insert_crossings_one(
      object: {
        name: $name
        note: $note
        mother_cultivar_id: $mother_cultivar_id
        father_cultivar_id: $father_cultivar_id
      }
    ) {
      id
      label_id
      name
      mother_cultivar_id
      father_cultivar_id
      note
      created
      modified
      is_variety
    }
  }
`;

const insertCultivarMutation = /* GraphQL */ `
  mutation InsertCultivar(
    $name_segment: citext!
    $lot_name_segment: citext! = "24A"
    $crossing_name: citext! = "C0"
    $orchard_name: citext! = "Orchard 1"
  ) {
    insert_cultivars_one(
      object: {
        name_segment: $name_segment
        lot: {
          data: {
            name_segment: $lot_name_segment
            crossing: { data: { name: $crossing_name } }
            orchard: { data: { name: $orchard_name } }
          }
        }
      }
    ) {
      id
      display_name
    }
  }
`;

const insertMotherPlantMutation = /* GraphQL */ `
  mutation InsertMotherPlant(
    $name: citext!
    $crossing_id: Int!
    $label_id: citext!
    $plant_group_name_segment: citext!
    $mother_cultivar_id: Int!
    $pollen_name: citext!
    $father_cultivar_id: Int!
  ) {
    insert_mother_plants_one(
      object: {
        name: $name
        crossing_id: $crossing_id
        plant: {
          data: {
            label_id: $label_id
            plant_group: {
              data: {
                name_segment: $plant_group_name_segment
                cultivar_id: $mother_cultivar_id
              }
            }
          }
        }
        pollen: {
          data: { name: $pollen_name, cultivar_id: $father_cultivar_id }
        }
      }
    ) {
      id
    }
  }
`;

async function insertCrossingWithTwoMotherPlants({ setFather = true } = {}) {
  const motherCultivar = await postOrFail({
    query: insertCultivarMutation,
    variables: {
      name_segment: '001',
      lot_name_segment: '24A',
      crossing_name: 'C1',
      orchard_name: 'Orchard 1',
    },
  });
  const fatherCultivar = await postOrFail({
    query: insertCultivarMutation,
    variables: {
      name_segment: '002',
      lot_name_segment: '24A',
      crossing_name: 'C2',
      orchard_name: 'Orchard 2',
    },
  });
  const motherCultivarId = motherCultivar.data.insert_cultivars_one.id;
  const fatherCultivarId = fatherCultivar.data.insert_cultivars_one.id;

  const crossing = await postOrFail({
    query: insertMutation,
    variables: {
      name: 'cross1',
      mother_cultivar_id: motherCultivarId,
      father_cultivar_id: setFather ? fatherCultivarId : null,
    },
  });
  const crossingId = crossing.data.insert_crossings_one.id;

  for (const i of [1, 2]) {
    await postOrFail({
      query: insertMotherPlantMutation,
      variables: {
        name: `Mother${i}`,
        crossing_id: crossingId,
        label_id: `0000000${i}`,
        plant_group_name_segment: `G${i}`,
        mother_cultivar_id: motherCultivarId,
        pollen_name: `pollen${i}`,
        father_cultivar_id: fatherCultivarId,
      },
    });
  }

  return { crossingId, motherCultivarId, fatherCultivarId };
}

afterEach(async () => {
  await postOrFail({
    query: /* GraphQL */ `
      mutation DeleteAllCrossings {
        delete_mother_plants(where: {}) {
          affected_rows
        }
        delete_pollen(where: {}) {
          affected_rows
        }
        delete_plants(where: {}) {
          affected_rows
        }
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
      name: 'Abcd',
      note: 'Some note',
    },
  });

  expect(resp.data.insert_crossings_one.id).toBeGreaterThan(0);
  expect(resp.data.insert_crossings_one.label_id).toMatch(/^X\d{8}$/);
  expect(resp.data.insert_crossings_one.name).toBe('Abcd');
  expect(resp.data.insert_crossings_one.mother_cultivar_id).toBeNull();
  expect(resp.data.insert_crossings_one.father_cultivar_id).toBeNull();
  expect(resp.data.insert_crossings_one.note).toBe('Some note');
  expect(resp.data.insert_crossings_one.created).toMatch(iso8601dateRegex);
  expect(resp.data.insert_crossings_one.modified).toEqual(
    resp.data.insert_crossings_one.created,
  );
  expect(resp.data.insert_crossings_one.is_variety).toBe(false);
});

test('label_id is X followed by the id zero-filled to 8 digits', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: { name: 'Abcd' },
  });

  const { id, label_id } = resp.data.insert_crossings_one;
  expect(label_id).toBe(`X${String(id).padStart(8, '0')}`);
});

test('label_id cannot be inserted', async () => {
  const resp = await post({
    query: /* GraphQL */ `
      mutation InsertCrossing {
        insert_crossings_one(object: { label_id: "X00000001", name: "Abcd" }) {
          id
        }
      }
    `,
  });

  expect(resp.errors[0].message).toEqual(
    "field 'label_id' not found in type: 'crossings_insert_input'",
  );
});

test('label_id cannot be updated', async () => {
  const resp1 = await postOrFail({
    query: insertMutation,
    variables: { name: 'Abcd' },
  });

  const resp = await post({
    query: /* GraphQL */ `
      mutation UpdateCrossing($id: Int!) {
        update_crossings_by_pk(
          pk_columns: { id: $id }
          _set: { label_id: "X00000001" }
        ) {
          id
        }
      }
    `,
    variables: { id: resp1.data.insert_crossings_one.id },
  });

  expect(resp.errors[0].message).toEqual(
    "field 'label_id' not found in type: 'crossings_set_input'",
  );
});

test('filtering by label_id is case-insensitive', async () => {
  const resp1 = await postOrFail({
    query: insertMutation,
    variables: { name: 'Abcd' },
  });

  const { id, label_id } = resp1.data.insert_crossings_one;

  const resp = await postOrFail({
    query: /* GraphQL */ `
      query CrossingByLabelId($label_id: citext!) {
        crossings(where: { label_id: { _eq: $label_id } }) {
          id
        }
      }
    `,
    variables: { label_id: label_id.toLowerCase() },
  });

  expect(resp.data.crossings).toEqual([{ id }]);
});

test('name is unique', async () => {
  const resp1 = await postOrFail({
    query: insertMutation,
    variables: {
      name: 'Abcd',
    },
  });
  const resp2 = await post({
    query: insertMutation,
    variables: {
      name: 'abcd',
    },
  });

  expect(resp1.data.insert_crossings_one.id).toBeGreaterThan(0);
  expect(resp2.errors[0].message).toMatch(/Uniqueness violation/);
});

test('name is required', async () => {
  const resp = await post({
    query: insertMutation,
    variables: {
      name: '',
    },
  });

  expect(resp.errors[0].message).toMatch(/Check constraint violation/);
});

test('modified', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      name: 'modified',
    },
  });

  const updated = await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateCrossing($id: Int!, $name: citext) {
        update_crossings_by_pk(pk_columns: { id: $id }, _set: { name: $name }) {
          id
          name
          modified
        }
      }
    `,
    variables: { id: resp.data.insert_crossings_one.id, name: 'EFGH' },
  });

  expect(
    new Date(updated.data.update_crossings_by_pk.modified).getTime(),
  ).toBeGreaterThan(
    new Date(resp.data.insert_crossings_one.modified).getTime(),
  );
});

test('mother cultivar can not be changed to a cultivar different from linked mother plants cultivar', async () => {
  const motherCultivar = await postOrFail({
    query: insertCultivarMutation,
    variables: {
      name_segment: '001',
      lot_name_segment: '24A',
      crossing_name: 'C1',
      orchard_name: 'Orchard 1',
    },
  });

  const crossing = await postOrFail({
    query: insertMutation,
    variables: {
      name: 'cross1',
      mother_cultivar_id: motherCultivar.data.insert_cultivars_one.id,
    },
  });

  await postOrFail({
    query: /* GraphQL */ `
      mutation InsertMotherPlant($crossing_id: Int!, $cultivar_id: Int!) {
        insert_mother_plants_one(
          object: {
            name: "Mother1"
            crossing_id: $crossing_id
            plant: {
              data: {
                label_id: "00000001"
                plant_group: {
                  data: { name_segment: "A", cultivar_id: $cultivar_id }
                }
              }
            }
          }
        ) {
          id
        }
      }
    `,
    variables: {
      crossing_id: crossing.data.insert_crossings_one.id,
      cultivar_id: motherCultivar.data.insert_cultivars_one.id,
    },
  });

  const newCultivar = await postOrFail({
    query: insertCultivarMutation,
    variables: {
      name_segment: '999',
      lot_name_segment: '24B',
      crossing_name: 'C2',
      orchard_name: 'Orchard 2',
    },
  });

  const updated = await post({
    query: /* GraphQL */ `
      mutation UpdateCrossing($id: Int!, $cultivar_id: Int) {
        update_crossings_by_pk(
          pk_columns: { id: $id }
          _set: { mother_cultivar_id: $cultivar_id }
        ) {
          id
        }
      }
    `,
    variables: {
      id: crossing.data.insert_crossings_one.id,
      cultivar_id: newCultivar.data.insert_cultivars_one.id,
    },
  });

  expect(updated.errors[0].extensions.internal.error.message).toEqual(
    'Failed to change mother cultivar: Mother plants for this crossing exist, but their plant has a different cultivar.',
  );
});

test('father cultivar can be changed to the same cultivar as the linked mother plants pollen cultivar', async () => {
  const motherCultivar = await postOrFail({
    query: insertCultivarMutation,
    variables: {
      name_segment: '001',
      lot_name_segment: '24A',
      crossing_name: 'C1',
      orchard_name: 'Orchard 1',
    },
  });

  const fatherCultivar = await postOrFail({
    query: insertCultivarMutation,
    variables: {
      name_segment: '002',
      lot_name_segment: '24A',
      crossing_name: 'C2',
      orchard_name: 'Orchard 2',
    },
  });

  const crossing = await postOrFail({
    query: insertMutation,
    variables: {
      name: 'Abcd',
      mother_cultivar_id: motherCultivar.data.insert_cultivars_one.id,
    },
  });

  await postOrFail({
    query: /* GraphQL */ `
      mutation InsertMotherPlant(
        $crossing_id: Int!
        $mother_cultivar_id: Int!
        $father_cultivar_id: Int!
      ) {
        insert_mother_plants_one(
          object: {
            name: "Mother1"
            crossing_id: $crossing_id
            plant: {
              data: {
                label_id: "00000001"
                plant_group: {
                  data: { name_segment: "A", cultivar_id: $mother_cultivar_id }
                }
              }
            }
            pollen: {
              data: { name: "pollen1", cultivar_id: $father_cultivar_id }
            }
          }
        ) {
          id
        }
      }
    `,
    variables: {
      crossing_id: crossing.data.insert_crossings_one.id,
      mother_cultivar_id: motherCultivar.data.insert_cultivars_one.id,
      father_cultivar_id: fatherCultivar.data.insert_cultivars_one.id,
    },
  });

  const updated = await post({
    query: /* GraphQL */ `
      mutation UpdateCrossing($id: Int!, $father_cultivar_id: Int!) {
        update_crossings_by_pk(
          pk_columns: { id: $id }
          _set: { father_cultivar_id: $father_cultivar_id }
        ) {
          id
        }
      }
    `,
    variables: {
      id: crossing.data.insert_crossings_one.id,
      father_cultivar_id: fatherCultivar.data.insert_cultivars_one.id,
    },
  });

  expect(updated.data.update_crossings_by_pk.id).toBeNumber();
});

test('father cultivar can not be changed to a cultivar different from linked pollen cultivar', async () => {
  const motherCultivar = await postOrFail({
    query: insertCultivarMutation,
    variables: {
      name_segment: '001',
      lot_name_segment: '24A',
      crossing_name: 'C1',
      orchard_name: 'Orchard 1',
    },
  });

  const crossing = await postOrFail({
    query: insertMutation,
    variables: {
      name: 'cross1',
      mother_cultivar_id: motherCultivar.data.insert_cultivars_one.id,
    },
  });

  await postOrFail({
    query: /* GraphQL */ `
      mutation InsertMotherPlant(
        $crossing_id: Int!
        $mother_cultivar_id: Int!
      ) {
        insert_mother_plants_one(
          object: {
            name: "Mother1"
            crossing_id: $crossing_id
            plant: {
              data: {
                label_id: "00000001"
                plant_group: {
                  data: { name_segment: "A", cultivar_id: $mother_cultivar_id }
                }
              }
            }
            pollen: {
              data: {
                name: "pollen1"
                cultivar: {
                  data: {
                    name_segment: "111"
                    lot: {
                      data: {
                        name_segment: "24Z"
                        orchard: { data: { name: "Orchard2" } }
                        crossing_id: $crossing_id
                      }
                    }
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
    variables: {
      crossing_id: crossing.data.insert_crossings_one.id,
      mother_cultivar_id: motherCultivar.data.insert_cultivars_one.id,
    },
  });

  const newCultivar = await postOrFail({
    query: insertCultivarMutation,
    variables: {
      name_segment: '002',
      lot_name_segment: '24A',
      crossing_name: 'C2',
      orchard_name: 'Orchard 3',
    },
  });

  const updated = await post({
    query: /* GraphQL */ `
      mutation UpdateCrossing($id: Int!, $cultivar_id: Int) {
        update_crossings_by_pk(
          pk_columns: { id: $id }
          _set: { father_cultivar_id: $cultivar_id }
        ) {
          id
        }
      }
    `,
    variables: {
      id: crossing.data.insert_crossings_one.id,
      cultivar_id: newCultivar.data.insert_cultivars_one.id,
    },
  });

  expect(updated.errors[0].extensions.internal.error.message).toEqual(
    'Failed to change father cultivar: Mother plants for this crossing exist, but their pollen has a different cultivar.',
  );
});

test('father & mother cultivar can be changed if no mother plant is linked', async () => {
  const crossing = await postOrFail({
    query: insertMutation,
    variables: {
      name: 'cross1',
    },
  });

  const newCultivar = await postOrFail({
    query: /* GraphQL */ `
      mutation InsertCultivar {
        insert_cultivars_one(
          object: {
            name_segment: "999"
            lot: {
              data: {
                name_segment: "24B"
                orchard: { data: { name: "Orchard10" } }
                crossing: { data: { name: "cross2" } }
              }
            }
          }
        ) {
          id
        }
      }
    `,
  });

  const updated = await post({
    query: /* GraphQL */ `
      mutation UpdateCrossing($id: Int!, $cultivar_id: Int) {
        update_crossings_by_pk(
          pk_columns: { id: $id }
          _set: {
            father_cultivar_id: $cultivar_id
            mother_cultivar_id: $cultivar_id
          }
        ) {
          id
        }
      }
    `,
    variables: {
      id: crossing.data.insert_crossings_one.id,
      cultivar_id: newCultivar.data.insert_cultivars_one.id,
    },
  });

  expect(updated.data.update_crossings_by_pk.id).toBeNumber();
});

test('crossing with multiple mother plants can be updated', async () => {
  const { crossingId, motherCultivarId, fatherCultivarId } =
    await insertCrossingWithTwoMotherPlants();

  // the frontend always sends all fields, including the unchanged cultivar ids
  const updated = await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateCrossing($id: Int!, $entity: crossings_set_input!) {
        update_crossings_by_pk(pk_columns: { id: $id }, _set: $entity) {
          id
          name
        }
      }
    `,
    variables: {
      id: crossingId,
      entity: {
        name: 'cross2',
        mother_cultivar_id: motherCultivarId,
        father_cultivar_id: fatherCultivarId,
      },
    },
  });

  expect(updated.data.update_crossings_by_pk.name).toBe('cross2');
});

test('mother cultivar can not be changed to a cultivar different from multiple linked mother plants cultivar', async () => {
  const { crossingId, fatherCultivarId } =
    await insertCrossingWithTwoMotherPlants();

  const updated = await post({
    query: /* GraphQL */ `
      mutation UpdateCrossing($id: Int!, $cultivar_id: Int) {
        update_crossings_by_pk(
          pk_columns: { id: $id }
          _set: { mother_cultivar_id: $cultivar_id }
        ) {
          id
        }
      }
    `,
    variables: { id: crossingId, cultivar_id: fatherCultivarId },
  });

  expect(updated.errors[0].extensions.internal.error.message).toEqual(
    'Failed to change mother cultivar: Mother plants for this crossing exist, but their plant has a different cultivar.',
  );
});

test('father cultivar can not be changed to a cultivar different from multiple linked pollen cultivar', async () => {
  const { crossingId, motherCultivarId } =
    await insertCrossingWithTwoMotherPlants();

  const updated = await post({
    query: /* GraphQL */ `
      mutation UpdateCrossing($id: Int!, $cultivar_id: Int) {
        update_crossings_by_pk(
          pk_columns: { id: $id }
          _set: { father_cultivar_id: $cultivar_id }
        ) {
          id
        }
      }
    `,
    variables: { id: crossingId, cultivar_id: motherCultivarId },
  });

  expect(updated.errors[0].extensions.internal.error.message).toEqual(
    'Failed to change father cultivar: Mother plants for this crossing exist, but their pollen has a different cultivar.',
  );
});

const updateFatherCultivarMutation = /* GraphQL */ `
  mutation UpdateCrossing($id: Int!, $cultivar_id: Int) {
    update_crossings_by_pk(
      pk_columns: { id: $id }
      _set: { father_cultivar_id: $cultivar_id }
    ) {
      id
      father_cultivar_id
    }
  }
`;

const removePollenOfMotherPlantsMutation = /* GraphQL */ `
  mutation RemovePollenOfMotherPlants {
    update_mother_plants(where: {}, _set: { pollen_id: null }) {
      affected_rows
    }
  }
`;

test('father cultivar can not be changed to a cultivar that matches only one of multiple linked pollen cultivars', async () => {
  // as long as the crossing has no father cultivar, its mother plants accept pollen of any cultivar
  const { crossingId, motherCultivarId, fatherCultivarId } =
    await insertCrossingWithTwoMotherPlants({ setFather: false });

  const pollen = await postOrFail({
    query: /* GraphQL */ `
      mutation InsertPollen($cultivar_id: Int!) {
        insert_pollen_one(
          object: { name: "pollen3", cultivar_id: $cultivar_id }
        ) {
          id
        }
      }
    `,
    variables: { cultivar_id: motherCultivarId },
  });
  await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateMotherPlant($pollen_id: Int!) {
        update_mother_plants(
          where: { name: { _eq: "Mother2" } }
          _set: { pollen_id: $pollen_id }
        ) {
          affected_rows
        }
      }
    `,
    variables: { pollen_id: pollen.data.insert_pollen_one.id },
  });

  const updated = await post({
    query: updateFatherCultivarMutation,
    variables: { id: crossingId, cultivar_id: fatherCultivarId },
  });

  expect(updated.errors[0].extensions.internal.error.message).toEqual(
    'Failed to change father cultivar: Mother plants for this crossing exist, but their pollen has a different cultivar.',
  );
});

test('father cultivar can not be removed if a linked mother plant has pollen', async () => {
  const { crossingId } = await insertCrossingWithTwoMotherPlants();

  const updated = await post({
    query: updateFatherCultivarMutation,
    variables: { id: crossingId, cultivar_id: null },
  });

  expect(updated.errors[0].extensions.internal.error.message).toEqual(
    'Failed to change father cultivar: Mother plants for this crossing exist, but their pollen has a different cultivar.',
  );
});

test('father cultivar can be removed if the linked mother plants have no pollen', async () => {
  const { crossingId } = await insertCrossingWithTwoMotherPlants();
  await postOrFail({ query: removePollenOfMotherPlantsMutation });

  const updated = await postOrFail({
    query: updateFatherCultivarMutation,
    variables: { id: crossingId, cultivar_id: null },
  });

  expect(updated.data.update_crossings_by_pk.father_cultivar_id).toBeNull();
});

test('father cultivar can be set to the cultivar of the linked pollen', async () => {
  const { crossingId, fatherCultivarId } =
    await insertCrossingWithTwoMotherPlants({ setFather: false });

  const updated = await postOrFail({
    query: updateFatherCultivarMutation,
    variables: { id: crossingId, cultivar_id: fatherCultivarId },
  });

  expect(updated.data.update_crossings_by_pk.father_cultivar_id).toBe(
    fatherCultivarId,
  );
});

test('deleting the father cultivar of a crossing without pollen removes it from the crossing', async () => {
  const { crossingId, fatherCultivarId } =
    await insertCrossingWithTwoMotherPlants();
  await postOrFail({ query: removePollenOfMotherPlantsMutation });

  await postOrFail({
    query: /* GraphQL */ `
      mutation DeleteFatherCultivar($id: Int!) {
        delete_pollen(where: { cultivar_id: { _eq: $id } }) {
          affected_rows
        }
        delete_cultivars_by_pk(id: $id) {
          id
        }
      }
    `,
    variables: { id: fatherCultivarId },
  });

  const crossing = await postOrFail({
    query: /* GraphQL */ `
      query Crossing($id: Int!) {
        crossings_by_pk(id: $id) {
          father_cultivar_id
        }
      }
    `,
    variables: { id: crossingId },
  });
  expect(crossing.data.crossings_by_pk.father_cultivar_id).toBeNull();
});

const updateMotherCultivarMutation = /* GraphQL */ `
  mutation UpdateCrossing($id: Int!, $cultivar_id: Int) {
    update_crossings_by_pk(
      pk_columns: { id: $id }
      _set: { mother_cultivar_id: $cultivar_id }
    ) {
      id
      mother_cultivar_id
    }
  }
`;

test('mother cultivar can not be removed if a mother plant is linked', async () => {
  const { crossingId } = await insertCrossingWithTwoMotherPlants();

  const updated = await post({
    query: updateMotherCultivarMutation,
    variables: { id: crossingId, cultivar_id: null },
  });

  expect(updated.errors[0].extensions.internal.error.message).toEqual(
    'Failed to change mother cultivar: Mother plants for this crossing exist, but their plant has a different cultivar.',
  );
});

test('mother cultivar can be removed if no mother plant is linked', async () => {
  const motherCultivar = await postOrFail({
    query: insertCultivarMutation,
    variables: { name_segment: '001' },
  });
  const crossing = await postOrFail({
    query: insertMutation,
    variables: {
      name: 'cross1',
      mother_cultivar_id: motherCultivar.data.insert_cultivars_one.id,
    },
  });

  const updated = await postOrFail({
    query: updateMotherCultivarMutation,
    variables: { id: crossing.data.insert_crossings_one.id, cultivar_id: null },
  });

  expect(updated.data.update_crossings_by_pk.mother_cultivar_id).toBeNull();
});

test('deleting the mother cultivar of a crossing with mother plants fails because of its plant groups', async () => {
  const { motherCultivarId } = await insertCrossingWithTwoMotherPlants();

  const deleted = await post({
    query: /* GraphQL */ `
      mutation DeleteCultivar($id: Int!) {
        delete_cultivars_by_pk(id: $id) {
          id
        }
      }
    `,
    variables: { id: motherCultivarId },
  });

  // the frontend turns this error into the advice to delete the plant groups first
  expect(deleted.errors[0].message).toMatch(
    /violates foreign key constraint "plant_groups_cultivar_id_fkey"/,
  );
});

test('crossing name cannot conflict with existing lot name_override', async () => {
  // First create a lot with name_override
  await postOrFail({
    query: /* GraphQL */ `
      mutation InsertLotWithNameOverride {
        insert_lots_one(
          object: {
            name_segment: "24A"
            name_override: "Conflict1"
            orchard: { data: { name: "TestOrch" } }
            crossing: { data: { name: "TestCr1" } }
          }
        ) {
          id
        }
      }
    `,
  });

  // Try to create a crossing with the same name as the lot's name_override
  const resp = await post({
    query: insertMutation,
    variables: {
      name: 'Conflict1',
    },
  });

  expect(resp.errors[0].extensions.internal.error.message).toMatch(
    /crossing name Conflict1 conflicts with existing lot name_override/,
  );
});

test('crossing name cannot conflict with existing cultivar name_override', async () => {
  // First create a cultivar with name_override
  await postOrFail({
    query: /* GraphQL */ `
      mutation InsertCultivarWithNameOverride {
        insert_cultivars_one(
          object: {
            name_segment: "001"
            name_override: "Conflict2"
            lot: {
              data: {
                name_segment: "24A"
                orchard: { data: { name: "TestOrch" } }
                crossing: { data: { name: "TestCr2" } }
              }
            }
          }
        ) {
          id
        }
      }
    `,
  });

  // Try to create a crossing with the same name as the cultivar's name_override
  const resp = await post({
    query: insertMutation,
    variables: {
      name: 'Conflict2',
    },
  });

  expect(resp.errors[0].extensions.internal.error.message).toMatch(
    /crossing name Conflict2 conflicts with existing cultivar name_override/,
  );
});

test('crossing name cannot conflict with existing plant group name_override', async () => {
  // First create a plant group with name_override
  await postOrFail({
    query: /* GraphQL */ `
      mutation InsertPlantGroupWithNameOverride {
        insert_plant_groups_one(
          object: {
            name_segment: "A"
            name_override: "Conflict3"
            cultivar: {
              data: {
                name_segment: "001"
                lot: {
                  data: {
                    name_segment: "24A"
                    orchard: { data: { name: "TestOrch" } }
                    crossing: { data: { name: "TestCr3" } }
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

  // Try to create a crossing with the same name as the plant group's name_override
  const resp = await post({
    query: insertMutation,
    variables: {
      name: 'Conflict3',
    },
  });

  expect(resp.errors[0].extensions.internal.error.message).toMatch(
    /crossing name Conflict3 conflicts with existing plant group name_override/,
  );
});

test('crossing name can be updated without conflicts', async () => {
  const resp = await postOrFail({
    query: insertMutation,
    variables: {
      name: 'Original',
    },
  });

  const updated = await postOrFail({
    query: /* GraphQL */ `
      mutation UpdateCrossing($id: Int!, $name: citext) {
        update_crossings_by_pk(pk_columns: { id: $id }, _set: { name: $name }) {
          id
          name
        }
      }
    `,
    variables: { id: resp.data.insert_crossings_one.id, name: 'Updated' },
  });

  expect(updated.data.update_crossings_by_pk.name).toBe('Updated');
});
