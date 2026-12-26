import { describe, it, expect } from 'vitest';
import AddModal from './AddModal.vue';
import {
  addQuasarPlugins,
  getField,
  mockQueries,
  mountModal,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

describe('AddModal with a template', () => {
  it('copies the plant without its elimination date', async () => {
    const group = { id: 2, display_name: 'Topaz.A', cultivar_id: 3 };
    const modal = await mountModal(AddModal, {
      props: { entityId: 'new', templateId: 1 },
      urqlMock: {
        executeQuery: mockQueries({
          Plant: urqlResp({
            plants_by_pk: {
              id: 1,
              label_id: '#00000001',
              plant_group: { ...group, cultivar: { id: group.cultivar_id } },
              date_planted: '2020-03-01',
              date_eliminated: '2024-05-01',
              disabled: true,
            },
          }),
          PlantGroups: urqlResp({ plant_groups: [group] }),
          PlantRows: urqlResp({ plant_rows: [] }),
          Rootstocks: urqlResp({ rootstocks: [] }),
          Graftings: urqlResp({ graftings: [] }),
        }),
      },
    });
    const input = (label: string) =>
      getField(modal, label).get<HTMLInputElement>('input').element;
    expect(input('Group').value).toBe('Topaz.A');
    expect(input('Date eliminated').value).toBe('');
  });
});
