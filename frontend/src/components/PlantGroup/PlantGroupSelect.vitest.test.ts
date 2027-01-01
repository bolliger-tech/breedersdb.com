import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { enableAutoUnmount } from '@vue/test-utils';
import { makeSubject } from 'wonka';
import PlantGroupSelect from './PlantGroupSelect.vue';
import {
  addQuasarPlugins,
  driveSelect,
  mockQueries,
  mount,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();
enableAutoUnmount(afterEach);

const topazB1 = { id: 1, display_name: 'Topaz.B1', cultivar_id: 1 };
const topazCultivar = {
  id: 1,
  display_name: 'Topaz',
  name_segment: 'Topaz',
  name_override: 'Topaz',
  plant_groups: [],
};

function mountSelect() {
  const groups = makeSubject<{ data: unknown }>();
  const mutation = makeSubject<{ data: unknown }>();
  const wrapper = mount(PlantGroupSelect, {
    props: { modelValue: null, autocreate: true },
    urqlMock: {
      executeQuery: mockQueries({
        PlantGroups: () => groups.source,
        PlantGroupAutocreateCandidates: urqlResp({
          lots_by_crossing: [],
          lots_by_exact_crossing: [],
          cultivars_by_name_override: [topazCultivar],
        }),
      }),
      executeMutation: () => mutation.source,
    },
  });
  const select = driveSelect(wrapper);
  return {
    ...select,
    load: async (plantGroups: unknown[]) => {
      groups.next({ data: { plant_groups: plantGroups } });
      await select.settle();
    },
    finishSaving: async (id: number) => {
      mutation.next({ data: { insert_plant_groups_one: { id } } });
      await select.settle();
    },
    selected: () => wrapper.emitted('update:modelValue')?.at(-1)?.[0],
  };
}

describe('PlantGroupSelect', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the proposals while the plant groups load', async () => {
    const select = mountSelect();
    await select.type('Topaz.B');
    expect(select.menu()).toBe('CreateTopaz.B');
  });

  it('moves from the loaded plant groups to the proposals with the arrow keys', async () => {
    const select = mountSelect();
    await select.type('Topaz.B');
    await select.load([topazB1]);
    expect(select.highlighted()).toEqual(['Topaz.B1']);

    await select.press('ArrowDown');
    expect(select.highlighted()).toEqual(['CreateTopaz.B']);
  });

  it('selects the created plant group if the plant groups load during the save', async () => {
    const select = mountSelect();
    await select.type('Topaz.B');
    await select.press('Enter');
    await select.load([topazB1]);
    expect(select.menu()).toBe('CreateTopaz.B');

    await select.finishSaving(2);
    expect(select.selected()).toBe(2);
  });
});
