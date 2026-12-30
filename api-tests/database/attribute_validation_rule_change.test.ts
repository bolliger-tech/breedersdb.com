import { test, expect, afterEach, describe } from 'bun:test';
import { post, postOrFail } from '../fetch';

const insertAttribute = /* GraphQL */ `
  mutation InsertAttribute(
    $name: citext!
    $data_type: attribute_data_types_enum!
    $validation_rule: jsonb!
  ) {
    insert_attributes_one(
      object: {
        name: $name
        data_type: $data_type
        attribute_type: OBSERVATION
        validation_rule: $validation_rule
      }
    ) {
      id
    }
  }
`;

const updateAttribute = /* GraphQL */ `
  mutation UpdateAttribute($id: Int!, $set: attributes_set_input!) {
    update_attributes_by_pk(pk_columns: { id: $id }, _set: $set) {
      id
      name
      validation_rule
    }
  }
`;

const insertValue = /* GraphQL */ `
  mutation InsertValue(
    $attribution_id: Int!
    $attribute_id: Int!
    $integer_value: Int
    $float_value: float8
    $not_attributable: Boolean = false
  ) {
    insert_attribution_values_one(
      object: {
        attribution_id: $attribution_id
        attribute_id: $attribute_id
        integer_value: $integer_value
        float_value: $float_value
        not_attributable: $not_attributable
        exceptional_attribution: false
      }
    ) {
      id
    }
  }
`;

const queryNotMatchingCount = /* GraphQL */ `
  query NotMatchingCount($id: Int!, $validation_rule: jsonb!) {
    attributes_by_pk(id: $id) {
      values_not_matching_validation_rule_count(
        args: { validation_rule: $validation_rule }
      )
    }
  }
`;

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

async function createAttribution() {
  const resp = await postOrFail({
    query: /* GraphQL */ `
      mutation InsertAttribution {
        insert_attributions_one(
          object: {
            author: "Author"
            date_attributed: "2024-01-01"
            attribution_form: { data: { name: "Form 1" } }
            lot: {
              data: {
                name_segment: "24A"
                crossing: { data: { name: "Cross1" } }
                orchard: { data: { name: "Orchard1" } }
              }
            }
          }
        ) {
          id
        }
      }
    `,
  });
  return resp.data.insert_attributions_one.id;
}

type ValidationRule = {
  min: number | null;
  max: number | null;
  step: number | null;
};

// Creates an attribute with the given rule and one value per entry of values.
// A value of null is inserted as not attributable.
async function createAttributeWithValues(
  data_type: string,
  validation_rule: ValidationRule,
  values: (number | null)[],
) {
  const resp = await postOrFail({
    query: insertAttribute,
    variables: { name: `Attribute ${data_type}`, data_type, validation_rule },
  });
  const attributeId = resp.data.insert_attributes_one.id;

  const attributionId = values.length ? await createAttribution() : null;
  for (const value of values) {
    await postOrFail({
      query: insertValue,
      variables: {
        attribution_id: attributionId,
        attribute_id: attributeId,
        integer_value: data_type === 'FLOAT' ? null : value,
        float_value: data_type === 'FLOAT' ? value : null,
        not_attributable: value === null,
      },
    });
  }

  return attributeId;
}

function updateRule(attributeId: number, validation_rule: ValidationRule) {
  return post({
    query: updateAttribute,
    variables: { id: attributeId, set: { validation_rule } },
  });
}

function errorMessage(resp: any) {
  return resp.errors?.[0].extensions.internal.error.message;
}

describe('changing the validation rule', () => {
  test.each([
    ['max', { min: 0, max: 1, step: 1 }],
    ['min', { min: 6, max: 999, step: 1 }],
    ['step', { min: 0, max: 999, step: 2 }],
  ])(
    'of an INTEGER attribute: a %s that a value does not match is refused',
    async (_, validation_rule) => {
      const attributeId = await createAttributeWithValues(
        'INTEGER',
        { min: 0, max: 999, step: 1 },
        [5],
      );

      const resp = await updateRule(attributeId, validation_rule);

      expect(errorMessage(resp)).toBe(
        "The validation rule can't be changed, because 1 values of the attribute don't match it. Change or delete these values first.",
      );
    },
  );

  test('of an INTEGER attribute: a rule all values match passes', async () => {
    const attributeId = await createAttributeWithValues(
      'INTEGER',
      { min: 0, max: 999, step: 1 },
      [5],
    );

    const resp = await updateRule(attributeId, { min: 5, max: 10, step: 5 });

    expect(resp.errors).toBeUndefined();
    expect(resp.data.update_attributes_by_pk.validation_rule).toEqual({
      min: 5,
      max: 10,
      step: 5,
    });
  });

  test('the error gives the number of values that do not match', async () => {
    const attributeId = await createAttributeWithValues(
      'INTEGER',
      { min: 0, max: 999, step: 1 },
      [1, 5, 7, 900],
    );

    const resp = await updateRule(attributeId, { min: 0, max: 6, step: 1 });

    expect(errorMessage(resp)).toBe(
      "The validation rule can't be changed, because 2 values of the attribute don't match it. Change or delete these values first.",
    );
  });

  test('of a RATING attribute: a max that a value does not match is refused', async () => {
    const attributeId = await createAttributeWithValues(
      'RATING',
      { min: 1, max: 9, step: 1 },
      [8],
    );

    const resp = await updateRule(attributeId, { min: 1, max: 5, step: 1 });

    expect(errorMessage(resp)).toBe(
      "The validation rule can't be changed, because 1 values of the attribute don't match it. Change or delete these values first.",
    );
  });

  test('of a FLOAT attribute: a step that a value does not match is refused', async () => {
    const attributeId = await createAttributeWithValues(
      'FLOAT',
      { min: 0, max: 20, step: 0.1 },
      [12.3],
    );

    const resp = await updateRule(attributeId, { min: 0, max: 20, step: 0.2 });

    expect(errorMessage(resp)).toBe(
      "The validation rule can't be changed, because 1 values of the attribute don't match it. Change or delete these values first.",
    );
  });

  // 12.2 - 3 is 9.199999999999999 in binary floating point
  test('of a FLOAT attribute: a step all values match passes', async () => {
    const attributeId = await createAttributeWithValues(
      'FLOAT',
      { min: 0, max: 20, step: 0.1 },
      [12.2],
    );

    const resp = await updateRule(attributeId, { min: 3, max: 20, step: 0.2 });

    expect(resp.errors).toBeUndefined();
  });

  test('of a FLOAT attribute: a step of 0 is refused before the values are checked', async () => {
    const attributeId = await createAttributeWithValues(
      'FLOAT',
      { min: 0, max: 20, step: 0.1 },
      [12.3],
    );

    const resp = await updateRule(attributeId, { min: 0, max: 20, step: 0 });

    expect(errorMessage(resp)).toBe('The step value must be greater than 0.');
  });

  test.each([
    ['INTEGER', 5],
    ['RATING', 5],
    ['FLOAT', 5.5],
  ])(
    'of a %s attribute with values: a rule with null values is refused',
    async (data_type, value) => {
      const attributeId = await createAttributeWithValues(
        data_type,
        { min: 0, max: 9, step: data_type === 'FLOAT' ? 0.5 : 1 },
        [value],
      );

      const resp = await updateRule(attributeId, {
        min: null,
        max: null,
        step: null,
      });

      expect(errorMessage(resp)).toBe(
        'For INTEGER, RATING and FLOAT the validation rule must contain min, max and step keys with number values.',
      );
    },
  );

  test('a not attributable value does not block a change', async () => {
    const attributeId = await createAttributeWithValues(
      'INTEGER',
      { min: 0, max: 999, step: 1 },
      [null],
    );

    const resp = await updateRule(attributeId, { min: 0, max: 1, step: 1 });

    expect(resp.errors).toBeUndefined();
  });

  test('values of other attributes do not block a change', async () => {
    await createAttributeWithValues(
      'INTEGER',
      { min: 0, max: 999, step: 1 },
      [5],
    );
    const resp = await postOrFail({
      query: insertAttribute,
      variables: {
        name: 'Other',
        data_type: 'INTEGER',
        validation_rule: { min: 0, max: 999, step: 1 },
      },
    });

    const update = await updateRule(resp.data.insert_attributes_one.id, {
      min: 0,
      max: 1,
      step: 1,
    });

    expect(update.errors).toBeUndefined();
  });

  test('an update of other fields passes', async () => {
    const attributeId = await createAttributeWithValues(
      'INTEGER',
      { min: 0, max: 999, step: 1 },
      [5],
    );

    const resp = await post({
      query: updateAttribute,
      variables: {
        id: attributeId,
        set: {
          name: 'Renamed',
          validation_rule: { min: 0, max: 999, step: 1 },
        },
      },
    });

    expect(resp.errors).toBeUndefined();
    expect(resp.data.update_attributes_by_pk.name).toBe('Renamed');
  });
});

describe('values_not_matching_validation_rule_count', () => {
  async function getCount(
    attributeId: number,
    validation_rule: ValidationRule,
  ) {
    const resp = await postOrFail({
      query: queryNotMatchingCount,
      variables: { id: attributeId, validation_rule },
    });
    return resp.data.attributes_by_pk.values_not_matching_validation_rule_count;
  }

  test('counts the values that do not match the given rule', async () => {
    const attributeId = await createAttributeWithValues(
      'INTEGER',
      { min: 0, max: 999, step: 1 },
      [1, 5, 7, 900, null],
    );

    expect(await getCount(attributeId, { min: 0, max: 999, step: 1 })).toBe(0);
    expect(await getCount(attributeId, { min: 0, max: 6, step: 1 })).toBe(2);
    expect(await getCount(attributeId, { min: 2, max: 999, step: 1 })).toBe(1);
  });

  test('checks the step of FLOAT values in numeric', async () => {
    const attributeId = await createAttributeWithValues(
      'FLOAT',
      { min: 0, max: 20, step: 0.1 },
      [12.2, 12.3],
    );

    expect(await getCount(attributeId, { min: 3, max: 20, step: 0.2 })).toBe(1);
  });
});
