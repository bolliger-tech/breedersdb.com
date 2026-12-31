import { test, expect, afterAll, beforeAll, describe } from 'bun:test';
import { post, postOrFail } from '../fetch';

type Row = Record<string, unknown>;

let ids: {
  orchard: number;
  crossing: number;
  lot: number;
  cultivar: number;
  plantGroup: number;
  plant: number;
  attributionForm: number;
  attribution: number;
  dateAttribute: number;
};

beforeAll(async () => {
  const plant = await postOrFail({
    query: /* GraphQL */ `
      mutation InsertPlantWithParents {
        insert_plants_one(
          object: {
            label_id: "00000001"
            plant_group: {
              data: {
                name_segment: "A"
                cultivar: {
                  data: {
                    name_segment: "001"
                    lot: {
                      data: {
                        name_segment: "24A"
                        orchard: { data: { name: "Orchard 1" } }
                        crossing: { data: { name: "Abcd" } }
                      }
                    }
                  }
                }
              }
            }
          }
        ) {
          id
          plant_group {
            id
            cultivar {
              id
              lot {
                id
                orchard_id
              }
            }
          }
        }
      }
    `,
  });
  const { id: plantId, plant_group } = plant.data.insert_plants_one;
  const { cultivar } = plant_group;

  const others = await postOrFail({
    query: /* GraphQL */ `
      mutation InsertCrossingAndAttribution($cultivar_id: Int!, $lot_id: Int!) {
        insert_crossings_one(
          object: { name: "Efgh", mother_cultivar_id: $cultivar_id }
        ) {
          id
        }
        insert_attributions_one(
          object: {
            author: "Author"
            date_attributed: "2024-03-21"
            lot_id: $lot_id
            attribution_form: { data: { name: "Form 1" } }
            attribution_values: {
              data: [
                {
                  text_value: "Text"
                  attribute: {
                    data: {
                      name: "Attribute of the attribution"
                      data_type: TEXT
                      attribute_type: OBSERVATION
                    }
                  }
                }
              ]
            }
          }
        ) {
          id
          attribution_form_id
        }
        insert_attributes_one(
          object: {
            name: "Date attribute"
            data_type: DATE
            attribute_type: OBSERVATION
          }
        ) {
          id
        }
      }
    `,
    variables: { cultivar_id: cultivar.id, lot_id: cultivar.lot.id },
  });

  ids = {
    orchard: cultivar.lot.orchard_id,
    // not the crossing of the cultivar, which can't be its own ancestor
    crossing: others.data.insert_crossings_one.id,
    lot: cultivar.lot.id,
    cultivar: cultivar.id,
    plantGroup: plant_group.id,
    plant: plantId,
    attributionForm: others.data.insert_attributions_one.attribution_form_id,
    attribution: others.data.insert_attributions_one.id,
    dateAttribute: others.data.insert_attributes_one.id,
  };
});

afterAll(async () => {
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
        delete_attributes(where: {}) {
          affected_rows
        }
        delete_mother_plants(where: {}) {
          affected_rows
        }
        delete_pollen(where: {}) {
          affected_rows
        }
        delete_plants(where: {}) {
          affected_rows
        }
        delete_plant_rows(where: {}) {
          affected_rows
        }
        delete_plant_groups(where: {}) {
          affected_rows
        }
        update_crossings(where: {}, _set: { mother_cultivar_id: null }) {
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

let rowCount = 1;

// The required columns of a new row, with unique names.
const requiredColumns: Record<string, (n: number, columns: Row) => Row> = {
  lots: (n) => ({
    crossing_id: ids.crossing,
    orchard_id: ids.orchard,
    name_segment:
      String(n % 100).padStart(2, '0') +
      String.fromCharCode(65 + Math.floor(n / 100)),
  }),
  plants: (n, { date_eliminated }) => ({
    plant_group_id: ids.plantGroup,
    // an eliminated plant is only accepted with the prefix
    label_id: (date_eliminated ? '#' : '') + String(n).padStart(8, '0'),
  }),
  plant_rows: (n) => ({ orchard_id: ids.orchard, name: `Row ${n}` }),
  mother_plants: (n) => ({
    crossing_id: ids.crossing,
    plant_id: ids.plant,
    name: `Mother plant ${n}`,
  }),
  pollen: (n) => ({ cultivar_id: ids.cultivar, name: `Pollen ${n}` }),
  attributions: () => ({
    lot_id: ids.lot,
    attribution_form_id: ids.attributionForm,
    author: 'Author',
    date_attributed: '2024-03-21',
    attribution_values: {
      data: [{ attribute_id: ids.dateAttribute, date_value: '2024-03-21' }],
    },
  }),
  attribution_values: () => ({
    attribution_id: ids.attribution,
    attribute_id: ids.dateAttribute,
    date_value: '2024-03-21',
  }),
};

function insert(table: string, columns: Row) {
  rowCount += 1;
  return post({
    query: `
      mutation Insert($object: ${table}_insert_input!) {
        row: insert_${table}_one(object: $object) { id ${Object.keys(columns).join(' ')} }
      }
    `,
    variables: {
      object: { ...requiredColumns[table](rowCount, columns), ...columns },
    },
  });
}

async function update(table: string, columns: Row) {
  const inserted = await insert(table, {});
  return post({
    query: `
      mutation Update($id: Int!, $set: ${table}_set_input!) {
        row: update_${table}_by_pk(pk_columns: { id: $id }, _set: $set) { ${Object.keys(columns).join(' ')} }
      }
    `,
    variables: { id: inserted.data.row.id, set: columns },
  });
}

async function expectRefused(table: string, column: string, value: unknown) {
  for (const save of [insert, update]) {
    const resp = await save(table, { [column]: value });
    expect(resp.errors?.[0].message).toContain(`${table}_${column}_check`);
  }
}

async function expectAccepted(table: string, column: string, value: unknown) {
  for (const save of [insert, update]) {
    const resp = await save(table, { [column]: value });
    expect(resp.errors).toBe(undefined);
    expect(resp.data.row[column]).toBe(value);
  }
}

const nullableDateColumns = [
  ['lots', 'date_sowed'],
  ['lots', 'date_planted'],
  ['plants', 'date_grafted'],
  ['plants', 'date_planted'],
  ['plants', 'date_labeled'],
  ['plants', 'date_eliminated'],
  ['plant_rows', 'date_created'],
  ['plant_rows', 'date_disabled'],
  ['mother_plants', 'date_impregnated'],
  ['mother_plants', 'date_fruits_harvested'],
  ['pollen', 'date_harvested'],
];

describe.each([
  ...nullableDateColumns,
  ['attributions', 'date_attributed'],
  ['attribution_values', 'date_value'],
])('%s.%s', (table, column) => {
  test.each(['1899-12-31', '2101-01-01', 'infinity', '-infinity'])(
    'refuses %s',
    (date) => expectRefused(table, column, date),
  );

  test.each(['1900-01-01', '2100-12-31'])('accepts %s', (date) =>
    expectAccepted(table, column, date),
  );
});

test.each(nullableDateColumns)('%s.%s accepts null', (table, column) =>
  expectAccepted(table, column, null),
);

// A date value is null if the attribute has another data type.
test('attribution_values.date_value accepts null', async () => {
  const resp = await postOrFail({
    query: /* GraphQL */ `
      mutation InsertTextValue($attribution_id: Int!) {
        insert_attribution_values_one(
          object: {
            attribution_id: $attribution_id
            text_value: "Text"
            attribute: {
              data: {
                name: "Text attribute"
                data_type: TEXT
                attribute_type: OBSERVATION
              }
            }
          }
        ) {
          date_value
        }
      }
    `,
    variables: { attribution_id: ids.attribution },
  });

  expect(resp.data.insert_attribution_values_one.date_value).toBeNull();
});

describe.each([
  ['lots', 'numb_seeds_sowed'],
  ['lots', 'numb_seedlings_grown'],
  ['lots', 'numb_seedlings_planted'],
  ['mother_plants', 'numb_flowers'],
  ['mother_plants', 'numb_fruits'],
  ['mother_plants', 'numb_seeds'],
  ['plants', 'distance_plant_row_start'],
])('%s.%s', (table, column) => {
  test('refuses -1', () => expectRefused(table, column, -1));

  test.each([0, null])('accepts %p', (value) =>
    expectAccepted(table, column, value),
  );
});

describe('plants.distance_plant_row_start', () => {
  test.each(['NaN', 'Infinity', '-Infinity'])('refuses %s', (value) =>
    expectRefused('plants', 'distance_plant_row_start', value),
  );

  test('accepts 1.25', () =>
    expectAccepted('plants', 'distance_plant_row_start', 1.25));
});
