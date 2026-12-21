import { describe, it, expect, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { LocalStorage } from 'quasar';
import EntityRelatedTable from './EntityRelatedTable.vue';
import { addQuasarPlugins } from 'src/utils/testHelpers';
import { i18n } from 'src/boot/i18n';

addQuasarPlugins();

// query order is by id, the default sort is by value descending
const rows = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1,
  value: (i * 5) % 12,
  label: `label-${String.fromCharCode(97 + ((i * 7) % 12))}`,
}));

const columns = [
  { name: 'id', label: 'ID', field: 'id', sortable: true },
  { name: 'value', label: 'Value', field: 'value', sortable: true },
  {
    name: 'label',
    label: 'Label',
    field: 'label',
    sortable: true,
    // reverse alphabetical to tell it apart from the default sort
    sort: (a: string, b: string) => b.localeCompare(a),
  },
];

function mountTable() {
  return mount(EntityRelatedTable, {
    props: {
      entityKey: 'test',
      rows,
      rowKey: 'id',
      columns,
      defaultSortBy: 'value',
      defaultDescending: true,
    },
    global: { plugins: [i18n] },
  });
}

function visibleIds(wrapper: ReturnType<typeof mountTable>) {
  return wrapper.findAll('tbody tr').map((tr) => Number(tr.find('td').text()));
}

function firstIds(
  compare: (a: (typeof rows)[0], b: (typeof rows)[0]) => number,
  count: number,
) {
  return [...rows]
    .sort(compare)
    .slice(0, count)
    .map((row) => row.id);
}

describe('EntityRelatedTable', () => {
  beforeEach(() => {
    LocalStorage.clear();
  });

  it('shows the first rows of the default sort order while collapsed', () => {
    const wrapper = mountTable();

    expect(visibleIds(wrapper)).toEqual(
      firstIds((a, b) => b.value - a.value, 6),
    );
  });

  it('shows the first rows of a new sort order while collapsed', async () => {
    const wrapper = mountTable();

    await wrapper.findAll('th')[0]!.trigger('click');

    expect(visibleIds(wrapper)).toEqual([1, 2, 3, 4, 5, 6]);

    await wrapper.findAll('th')[0]!.trigger('click');

    expect(visibleIds(wrapper)).toEqual([12, 11, 10, 9, 8, 7]);
  });

  it('selects the visible rows by a custom sort function', async () => {
    const wrapper = mountTable();

    await wrapper.findAll('th')[2]!.trigger('click');

    expect(visibleIds(wrapper)).toEqual(
      firstIds((a, b) => b.label.localeCompare(a.label), 6),
    );
  });

  it('shows all rows in the current sort order when expanded', async () => {
    const wrapper = mountTable();

    await wrapper.find('button').trigger('click');

    expect(visibleIds(wrapper)).toEqual(
      firstIds((a, b) => b.value - a.value, 12),
    );
  });

  it('saves only the sort column and direction', async () => {
    const wrapper = mountTable();

    await wrapper.findAll('th')[0]!.trigger('click');

    expect(
      LocalStorage.getItem('breedersdb-entity-related-table-pagination__test'),
    ).toEqual({ sortBy: 'id', descending: false });
  });

  it('restores the saved sort column and direction', () => {
    LocalStorage.set('breedersdb-entity-related-table-pagination__test', {
      sortBy: 'id',
      descending: true,
    });

    const wrapper = mountTable();

    expect(visibleIds(wrapper)).toEqual([12, 11, 10, 9, 8, 7]);
  });
});
