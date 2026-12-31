import { describe, it, expect } from 'vitest';
import AttributeDefaultValueInput from './AttributeDefaultValueInput.vue';
import EntityInput from 'src/components/Entity/Edit/EntityInput.vue';
import { addQuasarPlugins, mount } from 'src/utils/testHelpers';

addQuasarPlugins();

function mountInput(modelValue: string, dataType: 'DATE' | 'TEXT' = 'DATE') {
  return mount(AttributeDefaultValueInput, {
    props: {
      modelValue,
      dataType,
      validationRule: null,
      inputRef: null,
    },
  });
}

function validateInput(wrapper: ReturnType<typeof mountInput>) {
  return wrapper.getComponent(EntityInput).vm.validate();
}

describe('AttributeDefaultValueInput', () => {
  it.each([
    ['1900-01-02', '1 January 1900', '1900-01-01'],
    ['2100-12-30', '31 December 2100', '2100-12-31'],
  ])('with %s selected, offers %s', async (selected, day, date) => {
    const wrapper = mountInput(selected);

    await wrapper.get(`[aria-label="${day}"]`).trigger('click');

    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([date]);
  });

  it.each([
    ['1900-01-01', 'Previous month', 'Previous year'],
    ['2100-12-31', 'Next month', 'Next year'],
  ])('offers no dates beyond %s', (selected, month, year) => {
    const wrapper = mountInput(selected);

    for (const label of [month, year]) {
      expect(
        wrapper.get(`[aria-label="${label}"]`).attributes(),
      ).toHaveProperty('disabled');
    }
  });

  it.each(['1899-12-31', '2101-01-01', '0205-06-15'])(
    'offers no day of the month of %s',
    (selected) => {
      const days = mountInput(selected).findAll(
        '.q-date__calendar-days button',
      );

      expect(days).toHaveLength(0);
    },
  );

  it('rejects a text longer than the database limit', async () => {
    const wrapper = mountInput('a'.repeat(2048), 'TEXT');

    expect(await validateInput(wrapper)).toBe(false);
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain('The maximum length is 2047.');
  });

  it('accepts a text at the database limit', async () => {
    const wrapper = mountInput('a'.repeat(2047), 'TEXT');

    expect(await validateInput(wrapper)).toBe(true);
  });
});
