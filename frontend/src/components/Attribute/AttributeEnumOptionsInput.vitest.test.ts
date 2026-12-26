import { describe, it, expect } from 'vitest';
import { defineComponent, ref } from 'vue';
import { flushPromises } from '@vue/test-utils';
import AttributeEnumOptionsInput from './AttributeEnumOptionsInput.vue';
import type { EnumOptionInput } from './enumOption';
import {
  addQuasarPlugins,
  getButton,
  mount,
  startValidation,
} from 'src/utils/testHelpers';

addQuasarPlugins();

async function mountOptions(labels: string[]) {
  const wrapper = mount(
    defineComponent({
      components: { AttributeEnumOptionsInput },
      setup: () => ({
        options: ref<EnumOptionInput[]>(
          labels.map((label, position) => ({
            id: position + 1,
            label,
            position,
            disabled: false,
            is_default: false,
          })),
        ),
      }),
      template: '<AttributeEnumOptionsInput v-model="options" />',
    }),
  );
  await flushPromises();
  const input = wrapper.getComponent(AttributeEnumOptionsInput);
  return {
    validate: async () => (await startValidation(input)).result,
    removeFirstOption: () =>
      getButton(input, 'delete_outline').trigger('click'),
    text: () => input.text(),
  };
}

describe('AttributeEnumOptionsInput', () => {
  it('accepts options with different labels', async () => {
    const input = await mountOptions(['small', 'large']);
    expect(await input.validate()).toBe(true);
  });

  it('rejects an option without a label', async () => {
    // starts with one empty option
    const input = await mountOptions([]);
    expect(await input.validate()).toBe(false);
    expect(input.text()).toContain('Option is required');
  });

  it('rejects options with the same label', async () => {
    const input = await mountOptions(['same', 'Same ']);
    expect(await input.validate()).toBe(false);
    expect(input.text()).toContain('Option labels must be unique.');
  });

  it('rejects an empty list of options', async () => {
    const input = await mountOptions(['small']);
    await input.removeFirstOption();
    expect(await input.validate()).toBe(false);
    expect(input.text()).toContain('Add at least one option.');
  });
});
