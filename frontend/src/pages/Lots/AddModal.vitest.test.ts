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
  it.each([
    ['copies an active', false, 'Hillside'],
    ['does not copy a disabled', true, ''],
  ])('%s orchard', async (_, disabled, orchardName) => {
    const orchard = { id: 2, name: 'Hillside', disabled };
    const modal = await mountModal(AddModal, {
      props: { entityId: 'new', templateId: 1 },
      urqlMock: {
        executeQuery: mockQueries({
          Lot: urqlResp({
            lots_by_pk: {
              id: 1,
              name_segment: '24A',
              crossing_id: 3,
              orchard_id: orchard.id,
              orchard,
              plot: 'North',
            },
          }),
          Crossing: urqlResp({ crossings_by_pk: { id: 3, name: 'Abcd' } }),
          Crossings: urqlResp({ crossings: [{ id: 3, name: 'Abcd' }] }),
          Lots: urqlResp({ lots: [] }),
          // the select must not hide a copied ID of a disabled orchard
          Orchards: urqlResp({ orchards: [orchard] }),
        }),
      },
    });
    const input = (label: string) =>
      getField(modal, label).get<HTMLInputElement>('input, textarea').element;
    expect(input('Orchard').value).toBe(orchardName);
    expect(input('Crossing').value).toBe('Abcd');
    expect(input('Plot').value).toBe('North');
  });
});
