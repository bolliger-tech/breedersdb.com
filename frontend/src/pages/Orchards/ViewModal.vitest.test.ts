import { describe, it, expect } from 'vitest';
import ViewModal from './ViewModal.vue';
import EntityRelatedTable from 'src/components/Entity/EntityRelatedTable.vue';
import {
  addQuasarPlugins,
  mockQueries,
  mountModal,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

describe('ViewModal', () => {
  // only the active rows are listed, so the column would always be empty
  it('lists the plant rows without a disabled date column', async () => {
    const modal = await mountModal(ViewModal, {
      props: { entityId: 1 },
      urqlMock: {
        executeQuery: mockQueries({
          OrchardsCountPlantRowsAndLots: urqlResp(),
          Orchard: urqlResp({
            orchards_by_pk: {
              id: 1,
              name: 'Hillside',
              disabled: false,
              created: null,
              modified: null,
              plant_rows: [
                {
                  id: 2,
                  name: 'Row 1',
                  date_created: '2020-03-01',
                  date_disabled: null,
                },
              ],
              lots: [],
            },
          }),
        }),
      },
    });
    const rowsTable = modal
      .findAllComponents(EntityRelatedTable)
      .find((table) => table.text().includes('Row 1'))!;
    expect(rowsTable.get('thead').text()).toContain('Date created');
    expect(rowsTable.get('thead').text()).not.toContain('Date disabled');
  });
});
