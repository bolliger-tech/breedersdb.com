import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import PlantRowEntityForm, {
  type PlantRowEntityFormProps,
} from './PlantRowEntityForm.vue';
import OrchardSelect from 'src/components/Orchard/OrchardSelect.vue';
import {
  addQuasarPlugins,
  getField,
  mockQueries,
  mountEntityForm,
  startValidation,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const orchard = { id: 1, name: 'Hillside', disabled: false };
const otherOrchard = { id: 2, name: 'Riverside', disabled: false };

const newRow = {
  name: 'Row 1',
  orchard_id: orchard.id,
  date_created: null,
  date_disabled: null,
  disabled: false,
  note: null,
};

const NOT_UNIQUE_MESSAGE = 'This name is already in use.';

// `rowWithSameName` is in `orchard`
async function mountForm(
  plantRow: PlantRowEntityFormProps['plantRow'],
  rowWithSameName: { id: number },
) {
  const form = mountEntityForm(PlantRowEntityForm, {
    props: { plantRow },
    urqlMock: {
      executeQuery: mockQueries({
        Orchards: urqlResp({ orchards: [orchard, otherOrchard] }),
        UniqueQueryFor_plant_rows: ({ variables }) => {
          const { where } = variables as {
            where: { orchard_id: { _eq: number } };
          };
          return urqlResp({
            plant_rows:
              where.orchard_id._eq === orchard.id ? [rowWithSameName] : [],
          })();
        },
      }),
    },
  });
  await flushPromises();
  return {
    selectOrchard: async ({ id }: { id: number }) => {
      form.getComponent(OrchardSelect).vm.$emit('update:modelValue', id);
      await flushPromises();
    },
    validate: async () => (await startValidation(form)).result,
    nameText: () => getField(form, 'Name').text(),
  };
}

describe('PlantRowEntityForm', () => {
  it('accepts the unchanged name of the plant row', async () => {
    const form = await mountForm({ ...newRow, id: 10 }, { id: 10 });
    expect(await form.validate()).toBe(true);
  });

  it('rejects the name of another plant row in the orchard', async () => {
    const form = await mountForm({ ...newRow, id: 10 }, { id: 11 });
    expect(await form.validate()).toBe(false);
    expect(form.nameText()).toContain(NOT_UNIQUE_MESSAGE);
  });

  it('checks the name again when the orchard changes', async () => {
    const form = await mountForm(newRow, { id: 11 });
    await form.selectOrchard(otherOrchard);
    expect(form.nameText()).not.toContain(NOT_UNIQUE_MESSAGE);

    await form.selectOrchard(orchard);
    expect(form.nameText()).toContain(NOT_UNIQUE_MESSAGE);

    await form.selectOrchard(otherOrchard);
    expect(form.nameText()).not.toContain(NOT_UNIQUE_MESSAGE);
  });
});
