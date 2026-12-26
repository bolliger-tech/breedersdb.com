import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import AttributeEntityForm from './AttributeEntityForm.vue';
import AttributeDataTypeSelect from './AttributeDataTypeSelect.vue';
import {
  addQuasarPlugins,
  makeAttribute,
  mockQueries,
  mountEntityForm,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

describe('AttributeEntityForm', () => {
  it.each(['BOOLEAN', 'DATE', 'PHOTO', 'ATTACHMENT'])(
    'has no validation rule for the data type %s',
    async (dataType) => {
      const form = mountEntityForm(AttributeEntityForm, {
        props: { attribute: makeAttribute({ id: undefined }) },
        urqlMock: {
          executeQuery: mockQueries({
            UniqueQueryFor_attributes: urqlResp({ attributes: [] }),
          }),
        },
      });
      const ruleLabels = ['Minimum value', 'Maximum value', 'Step'];
      const shownRuleLabels = () =>
        ruleLabels.filter((label) => form.text().includes(label));
      expect(shownRuleLabels()).toEqual(ruleLabels);

      form
        .getComponent(AttributeDataTypeSelect)
        .vm.$emit('update:modelValue', dataType);
      await flushPromises();
      expect(shownRuleLabels()).toEqual([]);
      expect(form.emitted('change')?.at(-1)).toEqual([
        expect.objectContaining({ data_type: dataType, validation_rule: null }),
      ]);
    },
  );
});
