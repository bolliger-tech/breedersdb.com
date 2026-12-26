import { describe, it, expect } from 'vitest';
import { defineComponent, ref } from 'vue';
import { flushPromises } from '@vue/test-utils';
import AttributionInput, {
  type AttributionInputValue,
} from './AttributionInput.vue';
import {
  addQuasarPlugins,
  getButton,
  makeAttribute,
  mount,
  waitPromise,
} from 'src/utils/testHelpers';

addQuasarPlugins();

function mountInput({
  attribute = makeAttribute(),
  value,
}: {
  attribute?: ReturnType<typeof makeAttribute>;
  value?: AttributionInputValue;
} = {}) {
  // toggling NA off changes the model value in place, so it must be reactive
  const wrapper = mount(
    defineComponent({
      components: { AttributionInput },
      setup: () => ({
        attribute,
        value: ref<AttributionInputValue>(value),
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
    openNote: () => getButton(wrapper, 'Add note').trigger('click'),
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
    selectedOption: () =>
      wrapper.get<HTMLInputElement>('.q-select input').element.value,
    // the component disables its controls on a wrapper
    isEditable: () => !valueInput().element.closest('[aria-disabled="true"]'),
    hasNoteInput: () => note().exists(),
    note: () => note().element.value,
    error: () => wrapper.find('.attribution-input__error'),
  };
}

function makeEnumAttribute(
  options: { id: number; label: string; is_default?: true; disabled?: true }[],
) {
  return makeAttribute({
    data_type: 'ENUM',
    validation_rule: null,
    enum_options: options.map((option, position) => ({
      position,
      is_default: false,
      disabled: false,
      ...option,
    })),
  });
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

  it('keeps the note of a cleared value, but rejects it', async () => {
    const input = mountInput();
    await input.enterValue('42');
    await input.openNote();
    await input.enterNote('hail damage');

    await input.enterValue('');
    expect(input.note()).toBe('hail damage');
    expect(await input.validate()).toBe(false);
    expect(input.error().text()).toBe(
      'Add a value or remove the note / photo for this attribute.',
    );
  });

  describe('pre-selected option', () => {
    it('is preset', async () => {
      const attribute = makeEnumAttribute([
        { id: 1, label: 'round' },
        { id: 2, label: 'oblong', is_default: true },
      ]);
      const input = mountInput({ attribute });
      await flushPromises();
      expect(input.selectedOption()).toBe('oblong');
    });

    it('is not preset if it is disabled', async () => {
      const attribute = makeEnumAttribute([
        { id: 1, label: 'round' },
        { id: 2, label: 'oblong', is_default: true, disabled: true },
      ]);
      const input = mountInput({ attribute });
      await flushPromises();
      expect(input.selectedOption()).toBe('');
    });

    it('does not replace a recorded option that is disabled', async () => {
      const attribute = makeEnumAttribute([
        { id: 1, label: 'round', disabled: true },
        { id: 2, label: 'oblong', is_default: true },
      ]);
      const value = { attribute_enum_option_id: 1, not_attributable: false };
      const input = mountInput({ attribute, value });
      await flushPromises();
      expect(input.selectedOption()).toBe('round');
    });
  });
});
