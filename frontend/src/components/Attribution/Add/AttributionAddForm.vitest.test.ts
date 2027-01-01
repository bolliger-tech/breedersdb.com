import { beforeEach, describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { LocalStorage, QCard } from 'quasar';
import { makeSubject } from 'wonka';
import AttributionAddForm from './AttributionAddForm.vue';
import AttributionAddRepeatCounter from './AttributionAddRepeatCounter.vue';
import { AttributableEntities } from 'src/components/Attribution/attributableEntities';
import type { AttributeCardinalities } from 'src/graphql';
import {
  addQuasarPlugins,
  attributedCultivar,
  getButton,
  getField,
  makeAttribute,
  mockConsoleError,
  mountAttributionAddForm,
  urqlFailure,
  urqlResp,
  type MockQuery,
} from 'src/utils/testHelpers';

addQuasarPlugins();

async function mountForm({
  cardinality,
  existingValues,
  requiredAttribute,
  repeatTarget = 1,
  editId,
}: {
  cardinality: AttributeCardinalities;
  existingValues?: MockQuery;
  requiredAttribute?: ReturnType<typeof makeAttribute>;
  repeatTarget?: number;
  editId?: number;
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
        repeatTarget,
        editId,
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
    savedEvents: () =>
      wrapper.getComponent(AttributionAddForm).emitted('saved'),
    counter: () => wrapper.getComponent(AttributionAddRepeatCounter).text(),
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

  it('does not count an attribution that could not be saved', async () => {
    mockConsoleError();
    const { field, save, counter, executeMutation } = await mountForm({
      cardinality: 'REPEATABLE',
      repeatTarget: 3,
    });
    executeMutation.mockImplementation(urqlFailure());
    await field.get('input[type="number"]').setValue('42');
    await save();

    expect(executeMutation).toHaveBeenCalledOnce();
    expect(counter()).toBe('0\u00a0/\u00a03');
    expect(LocalStorage.getItem('breedersdb-attribute-repeat-count')).toEqual(
      [],
    );
  });

  it('counts an attribution once it is saved after a failed attempt', async () => {
    mockConsoleError();
    const options = { cardinality: 'REPEATABLE', repeatTarget: 3 } as const;
    const { field, save, savedEvents, executeMutation } =
      await mountForm(options);
    executeMutation.mockImplementationOnce(urqlFailure());
    executeMutation.mockImplementationOnce(
      urqlResp({ insert_attributions_one: { id: 30 } }),
    );
    await field.get('input[type="number"]').setValue('42');
    await save();
    await save();
    await vi.waitFor(() => expect(savedEvents()).toEqual([[1]]));

    // the saved form shows its progress in place of the counter
    const { counter } = await mountForm(options);
    expect(counter()).toBe('1\u00a0/\u00a03');
  });

  it('sends the same offline ID until the attribution is saved', async () => {
    mockConsoleError();
    const saveTwice = async () => {
      const { field, save, executeMutation } = await mountForm({
        cardinality: 'REPEATABLE',
      });
      executeMutation.mockImplementation(urqlFailure());
      await field.get('input[type="number"]').setValue('42');
      await save();
      await field.get('input[type="number"]').setValue('43');
      await save();
      const calls = executeMutation.mock.calls as unknown as [
        { variables: { offlineId: string } },
      ][];
      return calls.map(([{ variables }]) => variables.offlineId);
    };

    const [firstId, repeatedId] = await saveTwice();
    expect(firstId).toMatch(/^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-/); // UUIDv7
    expect(repeatedId).toBe(firstId);

    const [nextFormId] = await saveTwice();
    expect(nextFormId).toMatch(/^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-/);
    expect(nextFormId).not.toBe(firstId);
  });

  it('does not count a saved edit', async () => {
    const { field, save, counter, savedEvents, executeMutation } =
      await mountForm({
        cardinality: 'REPEATABLE',
        repeatTarget: 3,
        editId: 30,
      });
    executeMutation.mockImplementation(
      urqlResp({
        delete_attribution_values: { affected_rows: 1 },
        insert_attribution_values: { affected_rows: 1 },
      }),
    );
    await field.get('input[type="number"]').setValue('42');
    await save();
    await vi.waitFor(() => expect(savedEvents()).toEqual([[0]]));

    expect(counter()).toBe('0\u00a0/\u00a03');
  });
});
