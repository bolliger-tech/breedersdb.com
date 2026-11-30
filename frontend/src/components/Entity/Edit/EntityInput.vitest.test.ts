import { describe, it, expect } from 'vitest';
import EntityInput from './EntityInput.vue';
import { addQuasarPlugins, mount } from 'src/utils/testHelpers';

addQuasarPlugins();

async function validate(props: Record<string, unknown>) {
  const wrapper = mount(EntityInput, { props: { label: 'Note', ...props } });
  const valid = await (
    wrapper.vm as unknown as { validate: () => Promise<boolean> }
  ).validate();
  await wrapper.vm.$nextTick();
  return { valid, text: wrapper.text() };
}

describe('EntityInput', () => {
  it('rejects a textarea value longer than the database note limit', async () => {
    const { valid, text } = await validate({
      type: 'textarea',
      modelValue: 'a'.repeat(2048),
    });

    expect(valid).toBe(false);
    expect(text).toContain('The maximum length is 2047.');
  });

  it('accepts a textarea value at the database note limit', async () => {
    const { valid } = await validate({
      type: 'textarea',
      modelValue: 'a'.repeat(2047),
    });

    expect(valid).toBe(true);
  });

  it('rejects a value longer than an explicit max length', async () => {
    const { valid, text } = await validate({
      type: 'textarea',
      maxLength: 255,
      modelValue: 'a'.repeat(256),
    });

    expect(valid).toBe(false);
    expect(text).toContain('The maximum length is 255.');
  });

  it('keeps the rules passed by the caller', async () => {
    const { valid, text } = await validate({
      type: 'textarea',
      modelValue: 'x',
      rules: [(val: string) => val !== 'x' || 'No x allowed.'],
    });

    expect(valid).toBe(false);
    expect(text).toContain('No x allowed.');
  });
});
