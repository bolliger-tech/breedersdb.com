import { describe, it, expect } from 'vitest';
import AttributePreview from './AttributePreview.vue';
import { addQuasarPlugins, makeAttribute, mount } from 'src/utils/testHelpers';
import type { AttributeCardinalities } from 'src/graphql';

addQuasarPlugins();

function mountPreview(cardinality: AttributeCardinalities) {
  return mount(AttributePreview, {
    props: { attribute: makeAttribute({ cardinality }) },
  });
}

describe('AttributePreview', () => {
  it.each([
    ['UNIQUE_REPLACE', 'Can be assigned only once, overwritable.'],
    ['UNIQUE_BLOCK', 'Can be assigned only once, cannot be overwritten.'],
  ] as const)('shows the unique hint of %s', (cardinality, hint) => {
    expect(
      mountPreview(cardinality).get('.attribution-add-unique-hint').text(),
    ).toBe(hint);
  });

  it('shows no unique hint if the attribute is repeatable', () => {
    expect(
      mountPreview('REPEATABLE').find('.attribution-add-unique-hint').exists(),
    ).toBe(false);
  });
});
