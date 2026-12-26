import { beforeEach, describe, it, expect, vi } from 'vitest';
import { defineComponent } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { LocalStorage, QCard, QLayout } from 'quasar';
import { makeSubject } from 'wonka';
import AttributionAddForm from './AttributionAddForm.vue';
import { AttributableEntities } from 'src/components/Attribution/attributableEntities';
import type { AttributeCardinalities } from 'src/graphql';
import {
  addQuasarPlugins,
  getButton,
  getField,
  makeAttribute,
  mockQueries,
  mount,
  urqlFailure,
  urqlResp,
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
  const executeMutation = vi.fn(urqlResp());
  const wrapper = mount(
    defineComponent({
      // the save button is only rendered inside of a layout
      components: { AttributionAddForm, QLayout },
      setup: () => ({
        formProps: {
          entity: {
            type: AttributableEntities.Cultivar,
            data: {
              id: 10,
              display_name: 'Topaz',
              name_segment: 'Topaz',
              name_override: null,
            },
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
      }),
      template: '<QLayout><AttributionAddForm v-bind="formProps" /></QLayout>',
    }),
    {
      urqlMock: {
        executeQuery: mockQueries({
          GetFormName: urqlResp(),
          GetLastAttributed: urqlResp(),
          ...(existingValues && {
            ExistingUniqueAttributionValues: existingValues,
          }),
        }),
        executeMutation,
      },
    },
  );
  await flushPromises();
  // the dialog is rendered outside of the form's element
  const dialog = () => wrapper.findComponent(QCard);
  return {
    dialog,
    clickInDialog: async (label: string) => {
      await getButton(dialog(), label).trigger('click');
      await flushPromises();
    },
    field: getField(wrapper, attribute.name),
    save: async () => {
      await wrapper.get('.attribute-form-save-btn .q-btn').trigger('click');
      await flushPromises();
    },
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
