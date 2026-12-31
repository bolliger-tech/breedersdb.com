import { describe, it, expect } from 'vitest';
import AttributeDefaultValueInput from './AttributeDefaultValueInput.vue';
import { addQuasarPlugins, mount } from 'src/utils/testHelpers';

addQuasarPlugins();

function mountInput(modelValue: string) {
  return mount(AttributeDefaultValueInput, {
    props: {
      modelValue,
      dataType: 'DATE',
      validationRule: null,
      inputRef: null,
    },
  });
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
});
