import { describe, it, expect } from 'vitest';
import AnalyzeHeaderNote from './AnalyzeHeaderNote.vue';
import { addQuasarPlugins, mount } from 'src/utils/testHelpers';

addQuasarPlugins();

async function validate(modelValue: string | null) {
  const wrapper = mount(AnalyzeHeaderNote, { props: { modelValue } });
  const valid = await (
    wrapper.vm as unknown as { validate: () => Promise<boolean> }
  ).validate();
  await wrapper.vm.$nextTick();
  return { valid, text: wrapper.text() };
}

describe('AnalyzeHeaderNote', () => {
  it('rejects a note longer than the database limit', async () => {
    const { valid, text } = await validate('a'.repeat(2048));

    expect(valid).toBe(false);
    expect(text).toContain('The maximum length is 2047.');
  });

  it('accepts a note at the database limit', async () => {
    const { valid } = await validate('a'.repeat(2047));

    expect(valid).toBe(true);
  });

  it('accepts an empty note', async () => {
    const { valid } = await validate(null);

    expect(valid).toBe(true);
  });
});
