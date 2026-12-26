import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { defineComponent } from 'vue';
import { LocalStorage, QLayout, QPageContainer } from 'quasar';
import EliminatingPage from './EliminatingPage.vue';
import {
  addQuasarPlugins,
  getButton,
  getField,
  mockQueries,
  mount,
  urqlResp,
} from 'src/utils/testHelpers';

// Node reads TZ on each Date operation, so the user's time zone can be pinned here.
process.env.TZ = 'Europe/Zurich';

addQuasarPlugins();

const plant = {
  id: 1,
  label_id: '00000001',
  disabled: false,
  plant_group: {
    id: 2,
    display_name: 'Topaz.A',
    name_segment: 'A',
    name_override: null,
  },
};

describe('EliminatingPage', () => {
  beforeEach(() => {
    LocalStorage.set('breedersdb-plant-selector-input-method', 'label-id');
  });

  afterEach(() => {
    LocalStorage.clear();
    vi.useRealTimers();
  });

  it('eliminates the plant with the local date shortly after midnight', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-14T23:30:00Z')); // 00:30 in Zurich

    const executeMutation = vi.fn(urqlResp());
    const page = mount(
      defineComponent({
        components: { EliminatingPage, QLayout, QPageContainer },
        template:
          '<QLayout><QPageContainer><EliminatingPage /></QPageContainer></QLayout>',
      }),
      {
        urqlMock: {
          executeQuery: mockQueries({
            PlantByLabelId: urqlResp({ plants: [plant] }),
          }),
          executeMutation,
        },
      },
    );
    await flushPromises();
    const input = getField(page, 'Label ID').get('input');
    await input.setValue(plant.label_id);
    await input.trigger('keyup.enter');
    await flushPromises();
    await getButton(page, 'Eliminate').trigger('click');

    expect(executeMutation).toHaveBeenCalledOnce();
    expect(executeMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: { id: plant.id, dateEliminated: '2026-01-15' },
      }),
      expect.anything(),
    );
  });
});
