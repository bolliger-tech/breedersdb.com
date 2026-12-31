import { describe, it, expect } from 'vitest';
import AddModal from './AddModal.vue';
import {
  addQuasarPlugins,
  getFieldValue,
  mockQueries,
  mountModal,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

describe('AddModal with a template', () => {
  it('copies the plant row without its disabled date and note', async () => {
    const modal = await mountModal(AddModal, {
      props: { entityId: 'new', templateId: 1 },
      urqlMock: {
        executeQuery: mockQueries({
          PlantRow: urqlResp({
            plant_rows_by_pk: {
              id: 1,
              name: 'Row 1',
              orchard_id: 2,
              orchard: { id: 2, name: 'Hillside', disabled: false },
              date_created: '2020-03-01',
              date_disabled: '2024-05-01',
              disabled: true,
              note: 'hail damage',
            },
          }),
          Orchards: urqlResp({
            orchards: [{ id: 2, name: 'Hillside', disabled: false }],
          }),
        }),
      },
    });
    expect(getFieldValue(modal, 'Orchard')).toBe('Hillside');
    expect(getFieldValue(modal, 'Date disabled')).toBe('');
    expect(getFieldValue(modal, 'Notes')).toBe('');
  });

  it('does not copy a disabled orchard', async () => {
    const orchard = { id: 2, name: 'Hillside', disabled: true };
    const modal = await mountModal(AddModal, {
      props: { entityId: 'new', templateId: 1 },
      urqlMock: {
        executeQuery: mockQueries({
          // the cache still has the template from before the record was disabled
          PlantRow: (_, opts) =>
            urqlResp({
              plant_rows_by_pk: {
                id: 1,
                name: 'Row 1',
                orchard_id: orchard.id,
                orchard: {
                  ...orchard,
                  disabled: opts?.requestPolicy === 'network-only',
                },
                date_created: '2020-03-01',
              },
            })(),
          // the select must not hide a copied ID of a disabled orchard
          Orchards: urqlResp({ orchards: [orchard] }),
        }),
      },
    });
    expect(getFieldValue(modal, 'Orchard')).toBe('');
    expect(getFieldValue(modal, 'Date created')).toBe('2020-03-01');
  });
});
