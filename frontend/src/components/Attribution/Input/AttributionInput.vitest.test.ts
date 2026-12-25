import { describe, it, expect } from 'vitest';
import { defineComponent, ref } from 'vue';
import { flushPromises } from '@vue/test-utils';
import AttributionInput, {
  type AttributionInputValue,
} from './AttributionInput.vue';
import {
  addQuasarPlugins,
  makeAttribute,
  mount,
  waitPromise,
} from 'src/utils/testHelpers';

addQuasarPlugins();

function mountInput() {
  // toggling NA off changes the model value in place, so it must be reactive
  const wrapper = mount(
    defineComponent({
      components: { AttributionInput },
      setup: () => ({
        attribute: makeAttribute(),
        value: ref<AttributionInputValue>(),
      }),
      template: `
        <AttributionInput
          v-model="value"
          :attribute="attribute"
          :exceptional="false"
          :required="false"
        />`,
    }),
  );

  const valueInput = () =>
    wrapper.get<HTMLInputElement>('input[type="number"]');
  const naToggle = () => wrapper.get('[aria-label="Not assessable"]');
  const note = () => wrapper.find<HTMLTextAreaElement>('[aria-label="Note"]');
  const { validate } = wrapper.getComponent(AttributionInput).vm as unknown as {
    validate: () => Promise<boolean>;
  };

  return {
    enterValue: (value: string) => valueInput().setValue(value),
    toggleNa: async () => {
      await naToggle().trigger('click');
      await flushPromises();
    },
    enterNote: (text: string) => note().setValue(text),
    leaveNote: async () => {
      // q-input emits blur with a delay after these events
      await note().trigger('focusin');
      await note().trigger('focusout');
      await waitPromise(0);
    },
    validate: async () => {
      const isValid = await validate();
      await flushPromises();
      return isValid;
    },
    isNa: () => naToggle().attributes('aria-pressed') === 'true',
    value: () => valueInput().element.value,
    // the component disables its controls on a wrapper
    isEditable: () => !valueInput().element.closest('[aria-disabled="true"]'),
    hasNoteInput: () => note().exists(),
    note: () => note().element.value,
    error: () => wrapper.find('.attribution-input__error'),
  };
}

describe('AttributionInput', () => {
  describe('not assessable (NA)', () => {
    it('clears the input, which stays editable', async () => {
      const input = mountInput();
      await input.enterValue('42');

      await input.toggleNa();
      expect(input.isNa()).toBe(true);
      expect(input.value()).toBe('');
      expect(input.isEditable()).toBe(true);
    });

    it('gives an empty input when toggled off', async () => {
      const input = mountInput();
      await input.enterValue('42');
      await input.toggleNa();

      await input.toggleNa();
      expect(input.isNa()).toBe(false);
      expect(input.value()).toBe('');
    });

    it('is turned off by a value, which keeps the note', async () => {
      const input = mountInput();
      await input.toggleNa();
      await input.enterNote('hail damage');

      await input.enterValue('42');
      expect(input.isNa()).toBe(false);
      expect(input.value()).toBe('42');
      expect(input.note()).toBe('hail damage');
    });

    it('keeps the note when toggled off', async () => {
      const input = mountInput();
      await input.toggleNa();
      await input.enterNote('hail damage');

      await input.toggleNa();
      expect(input.isNa()).toBe(false);
      expect(input.note()).toBe('hail damage');
    });

    it('shows the empty reason input until toggled off', async () => {
      const input = mountInput();
      expect(input.hasNoteInput()).toBe(false);

      await input.toggleNa();
      await input.leaveNote();
      expect(input.hasNoteInput()).toBe(true);

      await input.toggleNa();
      expect(input.hasNoteInput()).toBe(false);
    });
  });

  it('rejects a note without a value until a value is entered', async () => {
    const input = mountInput();
    await input.toggleNa();
    await input.enterNote('hail damage');
    expect(await input.validate()).toBe(true);

    await input.toggleNa();
    expect(await input.validate()).toBe(false);
    expect(input.error().text()).toBe(
      'Add a value or remove the note / photo for this attribute.',
    );

    await input.enterValue('42');
    expect(input.error().exists()).toBe(false);
    expect(await input.validate()).toBe(true);
  });
});
