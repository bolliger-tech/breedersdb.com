import { describe, it, expect } from 'vitest';
import ViewModal from './ViewModal.vue';
import EntityViewTableRow from 'src/components/Entity/View/EntityViewTableRow.vue';
import {
  addQuasarPlugins,
  mockQueries,
  mountModal,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

async function getPedigreeRow(motherCultivarId: number | null) {
  const modal = await mountModal(ViewModal, {
    props: { entityId: 1 },
    urqlMock: {
      executeQuery: mockQueries({
        Cultivar: urqlResp({
          cultivars_by_pk: {
            id: 1,
            label_id: 'C00000001',
            display_name: 'Topaz',
            name_segment: 'Topaz',
            name_override: null,
            is_variety: true,
            created: '2020-01-01T00:00:00Z',
            modified: null,
            lot: {
              id: 2,
              name_segment: '20A',
              name_override: null,
              is_variety: true,
              crossing: {
                id: 3,
                name: 'Abcd',
                mother_cultivar_id: motherCultivarId,
                father_cultivar_id: null,
              },
            },
            plant_groups: [],
            cached_attributions: [],
          },
        }),
      }),
    },
  });
  return modal
    .findAllComponents(EntityViewTableRow)
    .find((row) => row.props('label') === 'Pedigree')!;
}

describe('ViewModal', () => {
  it('offers the pedigree of a cultivar with a known parent', async () => {
    const row = await getPedigreeRow(4);
    expect(row.get('button').text()).toBe('Show');
    expect(row.text()).not.toContain('Parents unknown');
  });

  it('says that the parents are unknown instead of offering a pedigree', async () => {
    const row = await getPedigreeRow(null);
    expect(row.text()).toContain('Parents unknown');
    expect(row.find('button').exists()).toBe(false);
  });
});
