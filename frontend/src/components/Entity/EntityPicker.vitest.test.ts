import { beforeEach, describe, it, expect } from 'vitest';
import { LocalStorage } from 'quasar';
import EntityPicker, { type EntityPickerProps } from './EntityPicker.vue';
import { addQuasarPlugins, getField, mount } from 'src/utils/testHelpers';
import { toKebabCase } from 'src/utils/stringUtils';

addQuasarPlugins();

async function typeLabelId(
  entityType: EntityPickerProps['entityType'],
  text: string,
) {
  LocalStorage.set(
    `breedersdb-${toKebabCase(entityType)}-selector-input-method`,
    'label-id',
  );
  const picker = mount(EntityPicker, { props: { entityType } });
  const field = getField(picker, 'Label ID');
  await field.get('input').setValue(text);
  return { picker, field };
}

describe('EntityPicker', () => {
  beforeEach(() => {
    LocalStorage.clear();
  });

  it.each([
    ['lot', 'X00000001', 'This is a crossing label. Scan a lot label.'],
    ['cultivar', 'L00000001', 'This is a lot label. Scan a cultivar label.'],
    ['plantGroup', 'L00000001', 'This is a lot label. Scan a group label.'],
    ['lot', 'abc', 'Invalid label ID'],
  ] as const)(
    'the %s picker rejects %s and picks nothing',
    async (entityType, text, message) => {
      const { picker, field } = await typeLabelId(entityType, text);
      expect(field.text()).not.toContain(message);

      await field.get('input').trigger('keyup.enter');
      expect(field.text()).toContain(message);
      expect(picker.emitted('input')).toEqual([[null]]);
    },
  );

  it.each([
    ['lot', 'L'],
    ['cultivar', 'C'],
    ['plantGroup', 'G'],
  ] as const)(
    'the %s picker shows the prefix %s for a short number',
    async (entityType, prefix) => {
      const { field } = await typeLabelId(entityType, '1234567');
      expect(field.get('.q-field__prefix').text()).toBe(prefix);
    },
  );

  it.each(['abc', '12345678', 'L1'])(
    'hides the prefix for %s',
    async (text) => {
      const { field } = await typeLabelId('lot', text);
      expect(field.find('.q-field__prefix').exists()).toBe(false);
    },
  );
});
