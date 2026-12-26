import { describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import CultivarNameSegmentInput from './CultivarNameSegmentInput.vue';
import {
  addQuasarPlugins,
  getButton,
  mockQueries,
  mount,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

describe('CultivarNameSegmentInput', () => {
  // Otherwise the cultivar's own segment would count as taken.
  it('excludes the edited cultivar from the search for the next free segment', async () => {
    const nextFreeQuery = vi.fn(
      urqlResp({
        lots_by_pk: { id: 7, next_free_cultivar_name_segment: '001' },
      }),
    );
    const input = mount(CultivarNameSegmentInput, {
      props: {
        modelValue: '',
        cultivarId: 42,
        lot: { id: 7, display_name: 'AxB.24A' },
        loading: false,
        lotError: false,
      },
      urqlMock: {
        executeQuery: mockQueries({
          CultivarNextFreeNameSegment: nextFreeQuery,
        }),
      },
    });
    await flushPromises();

    expect(nextFreeQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: { lotId: 7, excludeCultivarId: 42 },
      }),
      expect.anything(),
    );
    await getButton(input, 'Auto-fill').trigger('click');
    expect(input.emitted('update:modelValue')).toEqual([['001']]);
  });
});
