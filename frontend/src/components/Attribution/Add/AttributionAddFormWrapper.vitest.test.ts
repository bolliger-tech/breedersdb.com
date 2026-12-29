import { beforeEach, describe, it, expect, vi } from 'vitest';
import { defineComponent } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { LocalStorage, QLayout } from 'quasar';
import AttributionAddFormWrapper from './AttributionAddFormWrapper.vue';
import AttributionAddFormAddInput from './AttributionAddFormAddInput.vue';
import { AttributableEntities } from 'src/components/Attribution/attributableEntities';
import {
  addQuasarPlugins,
  getField,
  makeAttribute,
  mockQueries,
  mount,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const first = makeAttribute({ id: 1, name: 'First' });
const third = makeAttribute({ id: 3, name: 'Third' });
const extra = makeAttribute({ id: 4, name: 'Extra' });
const extra2 = makeAttribute({ id: 5, name: 'Extra 2' });

type Attribute = ReturnType<typeof makeAttribute>;
type FormFields = { attribute: Attribute; priority: number }[];

const cultivar = {
  id: 10,
  display_name: 'Topaz',
  name_segment: 'Topaz',
  name_override: null,
};

function makeRecordedValue(
  attribute: Attribute,
  value: number,
  exceptional = false,
) {
  return {
    attribute_id: attribute.id,
    attribute,
    integer_value: value,
    float_value: null,
    text_value: null,
    boolean_value: null,
    date_value: null,
    attribute_enum_option_id: null,
    not_attributable: false,
    text_note: null,
    photo_note: null,
    exceptional_attribution: exceptional,
  };
}

async function mountWrapper({
  fields,
  recordedValues,
}: {
  fields: FormFields;
  recordedValues?: ReturnType<typeof makeRecordedValue>[];
}) {
  const form = {
    id: 20,
    name: 'Form',
    attribution_form_fields: fields.map((field) => ({
      ...field,
      required: false,
    })),
  };
  const executeMutation = vi.fn(urqlResp());
  const wrapper = mount(
    defineComponent({
      // the save button is only rendered inside of a layout
      components: { AttributionAddFormWrapper, QLayout },
      setup: () => ({
        wrapperProps: {
          entity: { type: AttributableEntities.Cultivar, data: cultivar },
          form,
          date: '2026-01-01',
          author: 'Tester',
          repeatTarget: 1,
          edit: () => {},
          editId: recordedValues && 30,
        },
      }),
      template:
        '<QLayout><AttributionAddFormWrapper v-bind="wrapperProps" /></QLayout>',
    }),
    {
      urqlMock: {
        executeQuery: mockQueries({
          GetFormName: urqlResp(),
          GetLastAttributed: urqlResp(),
          Attributions: urqlResp({
            attributions_by_pk: {
              id: 30,
              author: 'Tester',
              date_attributed: '2026-01-01',
              attribution_form: form,
              attribution_values: recordedValues,
              plant: null,
              plant_group: null,
              cultivar,
              lot: null,
            },
          }),
        }),
        executeMutation,
      },
    },
  );
  await flushPromises();

  const input = (attribute: Attribute) =>
    getField(wrapper, attribute.name).get<HTMLInputElement>(
      'input[type="number"]',
    );
  return {
    enter: (attribute: Attribute, value: number) =>
      input(attribute).setValue(String(value)),
    shownValue: (attribute: Attribute) => input(attribute).element.value,
    addExtraAttribute: async (attribute: Attribute) => {
      wrapper
        .getComponent(AttributionAddFormAddInput)
        .vm.$emit('add', attribute);
      await flushPromises();
    },
    // [attribute id, value, is extra attribute]
    save: async () => {
      await wrapper.get('.attribute-form-save-btn .q-btn').trigger('click');
      await flushPromises();
      expect(executeMutation).toHaveBeenCalledOnce();
      const [{ variables }] = executeMutation.mock.calls[0] as unknown as [
        {
          variables: {
            attributionValues: ReturnType<typeof makeRecordedValue>[];
          };
        },
      ];
      return variables.attributionValues.map((value) => [
        value.attribute_id,
        value.integer_value,
        value.exceptional_attribution,
      ]);
    },
  };
}

describe('AttributionAddFormWrapper', () => {
  beforeEach(() => {
    LocalStorage.clear();
  });

  // the fields of disabled attributes are left out, which leaves gaps
  describe.each([
    { priorities: [0, 1] as const },
    { priorities: [0, 2] as const },
    { priorities: [1, 2] as const },
  ])('with fields of the priorities $priorities', ({ priorities }) => {
    const fields = [
      { attribute: first, priority: priorities[0] },
      { attribute: third, priority: priorities[1] },
    ];

    it('keeps the entered values when adding extra attributes', async () => {
      const { enter, shownValue, addExtraAttribute, save } = await mountWrapper(
        { fields },
      );
      await enter(first, 1);
      await enter(third, 3);
      await addExtraAttribute(extra);
      await addExtraAttribute(extra2);
      expect(shownValue(third)).toBe('3');

      await enter(extra, 4);
      await enter(extra2, 5);
      expect([first, third, extra, extra2].map(shownValue)).toEqual([
        '1',
        '3',
        '4',
        '5',
      ]);
      expect(await save()).toEqual([
        [1, 1, false],
        [3, 3, false],
        [4, 4, true],
        [5, 5, true],
      ]);
    });

    it('keeps the recorded values when editing', async () => {
      const { shownValue, save } = await mountWrapper({
        fields,
        recordedValues: [
          makeRecordedValue(first, 1),
          makeRecordedValue(third, 3),
          makeRecordedValue(extra, 4, true),
        ],
      });
      expect([first, third, extra].map(shownValue)).toEqual(['1', '3', '4']);
      expect(await save()).toEqual([
        [1, 1, false],
        [3, 3, false],
        [4, 4, true],
      ]);
    });

    it.each([
      { title: 'without a recorded extra attribute', recordedExtra: [] },
      {
        title: 'with a recorded extra attribute',
        recordedExtra: [makeRecordedValue(extra, 4, true)],
      },
    ])(
      'keeps the recorded values when adding an extra attribute $title',
      async ({ recordedExtra }) => {
        const { enter, addExtraAttribute, save } = await mountWrapper({
          fields,
          recordedValues: [
            makeRecordedValue(first, 1),
            makeRecordedValue(third, 3),
            ...recordedExtra,
          ],
        });
        await addExtraAttribute(extra2);
        await enter(extra2, 5);
        expect(await save()).toEqual([
          [1, 1, false],
          [3, 3, false],
          ...recordedExtra.map(() => [4, 4, true]),
          [5, 5, true],
        ]);
      },
    );
  });

  it('accepts an extra attribute in a form without enabled fields', async () => {
    const { enter, addExtraAttribute, save } = await mountWrapper({
      fields: [],
    });
    await addExtraAttribute(extra);
    await enter(extra, 4);
    expect(await save()).toEqual([[4, 4, true]]);
  });
});
