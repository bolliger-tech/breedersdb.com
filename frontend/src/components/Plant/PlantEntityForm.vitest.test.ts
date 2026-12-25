import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { CombinedError } from '@urql/vue';
import { fromValue, makeSubject } from 'wonka';
import PlantEntityForm from './PlantEntityForm.vue';
import PlantGroupSelect from 'src/components/PlantGroup/PlantGroupSelect.vue';
import {
  addQuasarPlugins,
  mockQueries,
  mountEntityForm,
  motherPlantsCount,
  startValidation,
  urqlResp,
  type MockQuery,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const group = { id: 1, display_name: 'Topaz.A', cultivar_id: 100 };
const sameCultivarGroup = { id: 2, display_name: 'Topaz.B', cultivar_id: 100 };
const otherCultivarGroup = { id: 3, display_name: 'Gala.A', cultivar_id: 200 };

const newPlant = {
  label_id: '00000010',
  plant_group: { id: group.id, cultivar: { id: group.cultivar_id } },
  distance_plant_row_start: null,
  date_grafted: null,
  date_planted: null,
  date_eliminated: null,
  date_labeled: null,
  rootstock: null,
  grafting: null,
  plant_row: null,
  note: null,
};
const savedPlant = { ...newPlant, id: 10 };

const IMMUTABLE_CULTIVAR_MESSAGE =
  'The plant is used as a mother plant. It can only be moved to a group of the same cultivar.';
const LOAD_ERROR_MESSAGE =
  "Failed to load the plant's mother plants, therefore the cultivar can't be changed.";

// without `count`, the test fails if the form queries it
async function mountForm(plant: typeof newPlant, count?: MockQuery) {
  const form = mountEntityForm(PlantEntityForm, {
    props: { plant },
    urqlMock: {
      executeQuery: mockQueries({
        PlantGroups: urqlResp({
          plant_groups: [group, sameCultivarGroup, otherCultivarGroup],
        }),
        PlantRows: urqlResp({ plant_rows: [] }),
        Rootstocks: urqlResp({ rootstocks: [] }),
        Graftings: urqlResp({ graftings: [] }),
        ...(count && { MotherPlantsCount: count }),
      }),
    },
  });
  await flushPromises();

  const select = form.getComponent(PlantGroupSelect);
  return {
    moveTo: async ({ id }: { id: number }) => {
      select.vm.$emit('update:modelValue', id);
      await flushPromises();
    },
    validate: () => startValidation(form),
    groupText: () => select.text(),
  };
}

const failed = urqlResp(new CombinedError({ graphQLErrors: ['failed'] }));

describe('PlantEntityForm', () => {
  it.each([
    ['accepts', 0, true],
    ['rejects', 1, false],
  ])(
    '%s another cultivar once %i mother plants are loaded',
    async (_, count, isValid) => {
      const response = makeSubject<{ data: unknown }>();
      const form = await mountForm(savedPlant, () => response.source);
      await form.moveTo(otherCultivarGroup);
      const validation = await form.validate();
      expect(validation.result).toBe('pending');

      response.next({ data: motherPlantsCount(count) });
      await flushPromises();
      expect(validation.result).toBe(isValid);
      expect(form.groupText().includes(IMMUTABLE_CULTIVAR_MESSAGE)).toBe(
        !isValid,
      );
    },
  );

  it('validates another cultivar with the refreshed instead of the cached number of mother plants', async () => {
    const response = makeSubject<{ data: unknown; stale: boolean }>();
    const form = await mountForm(savedPlant, () => response.source);
    response.next({ data: motherPlantsCount(0), stale: true });
    await form.moveTo(otherCultivarGroup);
    const validation = await form.validate();
    expect(validation.result).toBe('pending');

    response.next({ data: motherPlantsCount(1), stale: false });
    await flushPromises();
    expect(validation.result).toBe(false);
    expect(form.groupText()).toContain(IMMUTABLE_CULTIVAR_MESSAGE);
  });

  it('rejects another cultivar if the mother plants fail to load', async () => {
    const form = await mountForm(savedPlant, failed);
    await form.moveTo(otherCultivarGroup);
    expect((await form.validate()).result).toBe(false);
    expect(form.groupText()).toContain(LOAD_ERROR_MESSAGE);

    await form.moveTo(sameCultivarGroup);
    expect((await form.validate()).result).toBe(true);
    expect(form.groupText()).not.toContain(LOAD_ERROR_MESSAGE);
  });

  it.each<[string, MockQuery]>([
    ['loading', urqlResp()],
    ['refreshed', () => fromValue({ data: motherPlantsCount(1), stale: true })],
    ['failed', failed],
    ['loaded', urqlResp(motherPlantsCount(1))],
  ])(
    'accepts another group of the saved cultivar while the mother plants are %s',
    async (_, count) => {
      const form = await mountForm(savedPlant, count);
      await form.moveTo(sameCultivarGroup);
      expect((await form.validate()).result).toBe(true);
    },
  );

  it('accepts any group for a new plant', async () => {
    const form = await mountForm(newPlant);
    await form.moveTo(otherCultivarGroup);
    expect((await form.validate()).result).toBe(true);
  });
});
