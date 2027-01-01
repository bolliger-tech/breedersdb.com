import { afterEach, describe, it, expect } from 'vitest';
import { enableAutoUnmount } from '@vue/test-utils';
import { makeSubject } from 'wonka';
import PlantSelect from './PlantSelect.vue';
import {
  addQuasarPlugins,
  driveSelect,
  fakeSetTimeout,
  mockQueries,
  mount,
} from 'src/utils/testHelpers';

addQuasarPlugins();
fakeSetTimeout();
enableAutoUnmount(afterEach);

const searchHint = 'Type to search by label ID';

describe('PlantSelect', () => {
  it('asks for a label ID while the included plant loads and after', async () => {
    const response = makeSubject<{ data: unknown }>();
    const select = driveSelect(
      mount(PlantSelect, {
        props: { modelValue: null, includeId: 1, rules: [] },
        urqlMock: {
          executeQuery: mockQueries({ Plants: () => response.source }),
        },
      }),
    );
    await select.open();
    expect(select.menu()).toBe(searchHint);

    response.next({
      data: { plants: [{ id: 1, label_id: '00000001', disabled: false }] },
    });
    await select.settle();
    expect(select.menu()).toBe(searchHint);
  });
});
