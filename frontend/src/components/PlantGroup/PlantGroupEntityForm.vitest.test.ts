import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { CombinedError } from '@urql/vue';
import { makeSubject } from 'wonka';
import PlantGroupEntityForm, {
  type PlantGroupEntityFormProps,
} from './PlantGroupEntityForm.vue';
import {
  addQuasarPlugins,
  getField,
  mockQueries,
  mountEntityForm,
  motherPlantsCount,
  urqlResp,
  type MockQuery,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const cultivar = { id: 1, display_name: 'Topaz' };
const newGroup = {
  cultivar_id: cultivar.id,
  name_segment: 'A',
  name_override: null,
  disabled: false,
  note: null,
};
const savedGroup = { ...newGroup, id: 10 };

const locked = { value: 'Topaz', disabled: true };
const editable = { value: 'Topaz', disabled: false };

const HAS_MOTHER_PLANT_MESSAGE =
  'Cultivar cannot be changed, once a plant of the group is used as a mother plant.';

// without `count`, the test fails if the form queries it
async function mountForm(
  plantGroup: PlantGroupEntityFormProps['plantGroup'],
  count?: MockQuery,
) {
  const form = mountEntityForm(PlantGroupEntityForm, {
    props: { plantGroup },
    urqlMock: {
      executeQuery: mockQueries({
        Cultivars: urqlResp({
          cultivars: [cultivar],
          cultivars_by_pk: cultivar,
        }),
        PlantGroups: urqlResp({ plant_groups: [] }),
        ...(count && { MotherPlantsCount: count }),
      }),
    },
  });
  await flushPromises();

  const field = getField(form, 'Cultivar');
  return {
    state: () => {
      const { value, disabled } = field.get('input').element;
      return { value, disabled };
    },
    text: () => field.text(),
  };
}

describe('PlantGroupEntityForm', () => {
  it('locks the saved cultivar until the mother plants are loaded', async () => {
    const response = makeSubject<{ data: unknown }>();
    const field = await mountForm(savedGroup, () => response.source);
    expect(field.state()).toEqual(locked);

    response.next({ data: motherPlantsCount(0) });
    await flushPromises();
    expect(field.state()).toEqual(editable);
  });

  it('locks the saved cultivar while a cached number of mother plants is refreshed', async () => {
    const response = makeSubject<{ data: unknown; stale: boolean }>();
    const field = await mountForm(savedGroup, () => response.source);

    response.next({ data: motherPlantsCount(0), stale: true });
    await flushPromises();
    expect(field.state()).toEqual(locked);

    response.next({ data: motherPlantsCount(1), stale: false });
    await flushPromises();
    expect(field.state()).toEqual(locked);
    expect(field.text()).toContain(HAS_MOTHER_PLANT_MESSAGE);
  });

  it('keeps the saved cultivar locked if the mother plants fail to load', async () => {
    const field = await mountForm(
      savedGroup,
      urqlResp(new CombinedError({ graphQLErrors: ['failed'] })),
    );
    expect(field.state()).toEqual(locked);
    expect(field.text()).toContain(
      "Failed to load the group's mother plants, therefore the value can't be changed.",
    );
  });

  it('locks the saved cultivar of a group with a mother plant', async () => {
    const field = await mountForm(savedGroup, urqlResp(motherPlantsCount(1)));
    expect(field.state()).toEqual(locked);
    expect(field.text()).toContain(HAS_MOTHER_PLANT_MESSAGE);
  });

  it('does not lock the cultivar of a new group', async () => {
    const field = await mountForm(newGroup);
    expect(field.state()).toEqual(editable);
  });
});
