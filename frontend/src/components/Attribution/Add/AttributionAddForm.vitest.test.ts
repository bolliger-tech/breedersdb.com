import { beforeEach, describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { LocalStorage, QCard } from 'quasar';
import { makeSubject } from 'wonka';
import AttributionAddForm from './AttributionAddForm.vue';
import { AttributableEntities } from 'src/components/Attribution/attributableEntities';
import type { AttributeCardinalities } from 'src/graphql';
import {
  addQuasarPlugins,
  attributedCultivar,
  getButton,
  getField,
  makeAttribute,
  mountAttributionAddForm,
  urqlFailure,
  type MockQuery,
} from 'src/utils/testHelpers';

addQuasarPlugins();

async function mountForm({
  cardinality,
  existingValues,
  requiredAttribute,
}: {
  cardinality: AttributeCardinalities;
  existingValues?: MockQuery;
  requiredAttribute?: ReturnType<typeof makeAttribute>;
}) {
  const attribute = makeAttribute({ cardinality });
  const { wrapper, save, executeMutation } = await mountAttributionAddForm(
    AttributionAddForm,
    {
      props: {
        entity: {
          type: AttributableEntities.Cultivar,
          data: attributedCultivar,
        },
        formId: 20,
        fields: [
          { attribute, priority: 0, exceptional: false, required: false },
          ...(requiredAttribute
            ? [
                {
                  attribute: requiredAttribute,
                  priority: 1,
                  exceptional: false,
                  required: true,
                },
              ]
            : []),
        ],
        values: {},
        date: '2026-01-01',
        author: 'Tester',
        repeatTarget: 1,
        edit: () => {},
      },
      ...(existingValues && {
        queries: { ExistingUniqueAttributionValues: existingValues },
      }),
    },
  );
  // the dialog is rendered outside of the form's element
  const dialog = () => wrapper.findComponent(QCard);
  return {
    dialog,
    clickInDialog: async (label: string) => {
      await getButton(dialog(), label).trigger('click');
      await flushPromises();
    },
    field: getField(wrapper, attribute.name),
    save,
    executeMutation,
  };
}

describe('AttributionAddForm', () => {
  beforeEach(() => {
    LocalStorage.clear();
  });

  it('shows a loading hint until the recorded values are checked', async () => {
    const response = makeSubject<{ data: unknown }>();
    const { field } = await mountForm({
      cardinality: 'UNIQUE_BLOCK',
      existingValues: () => response.source,
    });
    const hint = () => field.get('.attribution-add-unique-hint').text();
    expect(hint()).toBe('Checking for a recorded value…');

    response.next({ data: { cached_attributions: [] } });
    await flushPromises();
    expect(hint()).toBe('Can be assigned only once, cannot be overwritten.');
  });

  it('shows a failed check on the unique inputs', async () => {
    const { field } = await mountForm({
      cardinality: 'UNIQUE_BLOCK',
      existingValues: urqlFailure(),
    });
    expect(field.get('.attribution-add-unique-hint').text()).toBe(
      'Could not check for a recorded value.',
    );
  });

  it('does not save a note without a value', async () => {
    const { field, save, executeMutation } = await mountForm({
      cardinality: 'REPEATABLE',
    });
    const naToggle = field.get('[aria-label="Not assessable"]');
    await naToggle.trigger('click');
    await flushPromises();
    await field.get('[aria-label="Note"]').setValue('hail damage');
    await naToggle.trigger('click');

    await save();
    expect(field.get('[role="alert"]').text()).toBe(
      'Add a value or remove the note / photo for this attribute.',
    );
    expect(executeMutation).not.toHaveBeenCalled();

    await field.get('input[type="number"]').setValue('42');
    await save();
    expect(executeMutation).toHaveBeenCalledOnce();
  });

  it('saves without a value of a required attribute only if confirmed', async () => {
    const { field, save, dialog, clickInDialog, executeMutation } =
      await mountForm({
        cardinality: 'REPEATABLE',
        requiredAttribute: makeAttribute({ id: 2, name: 'Fruit weight' }),
      });
    await field.get('input[type="number"]').setValue('42');

    await save();
    expect(dialog().text()).toContain('Empty Required Fields');
    expect(dialog().text()).toContain('Fruit weight');
    await clickInDialog('Close');
    expect(executeMutation).not.toHaveBeenCalled();

    await save();
    await clickInDialog('Save Anyway');
    expect(executeMutation).toHaveBeenCalledOnce();
  });
});
