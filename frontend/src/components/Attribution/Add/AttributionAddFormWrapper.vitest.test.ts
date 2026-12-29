import { beforeEach, describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { LocalStorage } from 'quasar';
import { CombinedError } from '@urql/vue';
import { makeSubject, merge } from 'wonka';
import { reactive } from 'vue';
import AttributionAddFormWrapper from './AttributionAddFormWrapper.vue';
import AttributionAddFormAddInput from './AttributionAddFormAddInput.vue';
import BaseGraphqlError from 'src/components/Base/BaseGraphqlError.vue';
import { AttributableEntities } from 'src/components/Attribution/attributableEntities';
import {
  addQuasarPlugins,
  attributedCultivar,
  getField,
  makeAttribute,
  mountAttributionAddForm,
  urqlFailure,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const first = makeAttribute({ id: 1, name: 'First' });
const third = makeAttribute({ id: 3, name: 'Third' });
const extra = makeAttribute({ id: 4, name: 'Extra' });
const extra2 = makeAttribute({ id: 5, name: 'Extra 2' });

type Attribute = ReturnType<typeof makeAttribute>;
type FormFields = { attribute: Attribute; priority: number }[];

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
  const props = reactive({
    entity: {
      type: AttributableEntities.Cultivar,
      data: attributedCultivar,
    },
    form,
    date: '2026-01-01',
    author: 'Tester',
    repeatTarget: 1,
    edit: () => {},
    editId: recordedValues && 30,
  });
  const attribution = {
    id: 30,
    author: 'Tester',
    date_attributed: '2026-01-01',
    attribution_form: form,
    attribution_values: recordedValues,
    plant: null,
    plant_group: null,
    cultivar: attributedCultivar,
    lot: null,
  };
  const reload = makeSubject<{ error: CombinedError }>();
  const { wrapper, save, executeMutation } = await mountAttributionAddForm(
    AttributionAddFormWrapper,
    {
      props,
      queries: {
        Attributions: ({ variables }) =>
          variables?.id === attribution.id
            ? merge([
                urqlResp({ attributions_by_pk: attribution })(),
                reload.source,
              ])
            : urqlFailure()(),
      },
    },
  );

  const input = (attribute: Attribute) =>
    getField(wrapper, attribute.name).get<HTMLInputElement>(
      'input[type="number"]',
    );
  return {
    wrapper,
    // urql drops the data of a query if its reload fails
    failReload: async () => {
      reload.next({ error: new CombinedError({ graphQLErrors: ['failed'] }) });
      await flushPromises();
    },
    setEditId: async (editId: number | undefined) => {
      props.editId = editId;
      await flushPromises();
    },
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
      await save();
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

  describe('if the edited attribution cannot be loaded', () => {
    async function mountEdit() {
      return mountWrapper({
        fields: [{ attribute: first, priority: 0 }],
        recordedValues: [makeRecordedValue(first, 1)],
      });
    }

    // a failed delete also reloads the attribution
    it('keeps the form and the entered values after a failed reload', async () => {
      const { wrapper, enter, failReload, shownValue } = await mountEdit();
      await enter(first, 2);
      await failReload();

      expect(shownValue(first)).toBe('2');
      expect(wrapper.findComponent(BaseGraphqlError).exists()).toBe(false);
    });

    it('shows the form for a new attribution after a failed reload', async () => {
      const { failReload, setEditId, shownValue } = await mountEdit();
      await failReload();
      await setEditId(undefined);

      expect(shownValue(first)).toBe('');
    });

    it('shows the error in place of the attribution edited before', async () => {
      const { wrapper, setEditId } = await mountEdit();
      await setEditId(31);

      expect(wrapper.findComponent(BaseGraphqlError).exists()).toBe(true);
      expect(wrapper.findComponent(AttributionAddFormAddInput).exists()).toBe(
        false,
      );
    });
  });
});
