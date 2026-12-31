import { describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import PlantModalEdit from './PlantModalEdit.vue';
import {
  addQuasarPlugins,
  getButton,
  getField,
  mockPendingQueries,
  mockQueries,
  mountModal,
  typeText,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

describe('PlantModalEdit', () => {
  // The database only accepts a label ID with 8 digits.
  it('adds the leading zeros to a label ID that was typed during the validation', async () => {
    const { executeQuery, requests: checks } = mockPendingQueries<
      { label_id: string },
      { data: { plants_next_free_label_id: { label_id: string }[] } }
    >();
    const respondToChecks = async () => {
      for (const { variables, respond } of checks) {
        await respond({
          data: { plants_next_free_label_id: [{ ...variables }] },
        });
      }
    };
    const executeMutation = vi.fn(urqlResp());
    const modal = await mountModal(PlantModalEdit, {
      props: {
        title: 'New',
        plant: {
          label_id: '',
          plant_group: { id: 1, cultivar: { id: 100 } },
          distance_plant_row_start: null,
          date_grafted: null,
          date_planted: null,
          date_eliminated: null,
          date_labeled: null,
          rootstock: null,
          grafting: null,
          plant_row: null,
          note: null,
        },
      },
      urqlMock: {
        executeQuery: mockQueries({
          NextFreeLabelId: executeQuery,
          PlantGroups: urqlResp({
            plant_groups: [
              { id: 1, display_name: 'Topaz.A', cultivar_id: 100 },
            ],
          }),
          PlantRows: urqlResp({ plant_rows: [] }),
          Rootstocks: urqlResp({ rootstocks: [] }),
          Graftings: urqlResp({ graftings: [] }),
        }),
        executeMutation,
      },
    });
    const input = getField(modal, 'Label ID').get('input');
    await input.setValue('00000003');
    await getButton(modal, 'Save').trigger('click');
    await flushPromises();
    await typeText(input, '7');

    await vi.waitFor(async () => {
      await respondToChecks();
      expect(executeMutation).toHaveBeenCalledOnce();
    });

    expect(executeMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: {
          entity: expect.objectContaining({ label_id: '00000007' }),
        },
      }),
      expect.anything(),
    );
  });
});
