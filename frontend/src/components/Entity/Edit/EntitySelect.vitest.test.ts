import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { enableAutoUnmount } from '@vue/test-utils';
import { makeSubject } from 'wonka';
import CultivarSelect from 'src/components/Cultivar/CultivarSelect.vue';
import {
  addQuasarPlugins,
  driveSelect,
  mockQueries,
  mount,
} from 'src/utils/testHelpers';

addQuasarPlugins();
enableAutoUnmount(afterEach);

const elstar = { id: 1, display_name: 'Elstar' };
const topaz = { id: 2, display_name: 'Topaz' };
const topazRed = { id: 3, display_name: 'Topaz Red' };
const topazTwo = { id: 4, display_name: 'Topaz Two' };

function mountSelect() {
  const response = makeSubject<{ data: unknown; stale: boolean }>();
  const wrapper = mount(CultivarSelect, {
    props: { modelValue: null },
    urqlMock: {
      executeQuery: mockQueries({ Cultivars: () => response.source }),
    },
  });
  const select = driveSelect(wrapper);
  return {
    ...select,
    load: async (cultivars: unknown[], { stale = false } = {}) => {
      response.next({ data: { cultivars }, stale });
      await select.settle();
    },
    selected: () => wrapper.emitted('update:modelValue')?.at(-1)?.[0],
  };
}

describe('EntitySelect', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the matches of the typed term if the options load before', async () => {
    const select = mountSelect();
    await select.load([elstar, topaz]);
    await select.type('topaz');
    expect(select.options()).toEqual(['Topaz']);
    expect(select.highlighted()).toEqual(['Topaz']);
  });

  it('shows the matches of the typed term once the options load', async () => {
    const select = mountSelect();
    await select.type('topaz');
    await select.load([elstar, topaz]);
    expect(select.options()).toEqual(['Topaz']);
  });

  it('shows all options of an open menu once they load', async () => {
    const select = mountSelect();
    await select.open();
    await select.load([elstar, topaz]);
    expect(select.options()).toEqual(['Elstar', 'Topaz']);
  });

  it('shows a match that only the refreshed list contains', async () => {
    const select = mountSelect();
    await select.load([elstar], { stale: true });
    await select.type('topaz');
    expect(select.options()).toEqual([]);

    await select.load([elstar, topaz]);
    expect(select.options()).toEqual(['Topaz']);
  });

  it('does not open a closed menu when the options load', async () => {
    const select = mountSelect();
    await select.type('topaz');
    await select.press('Escape');
    // a select without focus never opens its menu
    await select.input.trigger('focusin');
    expect(select.isOpen()).toBe(false);

    await select.load([elstar, topaz]);
    expect(select.isOpen()).toBe(false);
  });

  it('keeps the typed text and selects nothing when the options load', async () => {
    const select = mountSelect();
    await select.type('topaz');
    await select.load([elstar, topaz]);
    expect(select.input.element.value).toBe('topaz');
    expect(select.selected()).toBeUndefined();
  });

  it('highlights the first match when the options load after the user typed', async () => {
    const select = mountSelect();
    await select.type('topaz');
    await select.load([elstar, topaz, topazRed]);
    expect(select.highlighted()).toEqual(['Topaz']);

    await select.press('Enter');
    expect(select.selected()).toBe(topaz.id);
  });

  it.each([
    ['does not change the matches', [elstar, topaz, topazRed, topazTwo]],
    [
      'adds a match before it',
      [topaz, { id: 5, display_name: 'Topaz A' }, topazRed, topazTwo],
    ],
    ['removes a match before it', [topazRed, topazTwo]],
  ])(
    'keeps the option highlighted that the user chose if a refresh %s',
    async (_, refreshed) => {
      const select = mountSelect();
      await select.load([elstar, topaz, topazRed, topazTwo], { stale: true });
      await select.type('topaz');
      await select.press('ArrowDown');
      expect(select.highlighted()).toEqual(['Topaz Red']);

      await select.load(refreshed.map((cultivar) => ({ ...cultivar })));
      expect(select.highlighted()).toEqual(['Topaz Red']);
    },
  );

  it('highlights the first match if a refresh removes the highlighted option', async () => {
    const select = mountSelect();
    await select.load([topaz, topazRed, topazTwo], { stale: true });
    await select.type('topaz');
    await select.press('ArrowDown');

    await select.load([topaz, topazTwo]);
    expect(select.highlighted()).toEqual(['Topaz']);
  });

  it('highlights nothing if the user left the options before a refresh', async () => {
    const select = mountSelect();
    await select.load([topaz, topazRed], { stale: true });
    await select.type('topaz');
    await select.press('ArrowUp');
    expect(select.highlighted()).toEqual([]);

    await select.load([topaz, topazRed, topazTwo]);
    expect(select.options()).toHaveLength(3);
    expect(select.highlighted()).toEqual([]);
  });

  it('shows a loading indicator until the options are loaded', async () => {
    const select = mountSelect();
    await select.type('gala');
    expect(select.menu()).toBe('Loading...');

    await select.load([elstar, topaz]);
    expect(select.menu()).toBe('No results');
  });
});
