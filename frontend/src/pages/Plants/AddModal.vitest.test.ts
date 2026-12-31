import { describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import AddModal from './AddModal.vue';
import PlantLabelIdEdit from 'src/components/Plant/PlantLabelIdEdit.vue';
import {
  addQuasarPlugins,
  getButton,
  getFieldValue,
  mockQueries,
  mountModal,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

async function mountWithTemplate(disabled: { group: boolean; row: boolean }) {
  const group = { id: 2, display_name: 'Topaz.A', cultivar_id: 3 };
  const row = { id: 4, name: 'Row 1', orchard: { id: 5, name: 'Hillside' } };
  const executeMutation = vi.fn(urqlResp());
  const modal = await mountModal(AddModal, {
    props: { entityId: 'new', templateId: 1 },
    urqlMock: {
      executeQuery: mockQueries({
        // the cache still has the template from before the records were disabled
        Plant: (_, opts) =>
          urqlResp({
            plants_by_pk: {
              id: 1,
              label_id: '00000001',
              plant_group: {
                ...group,
                cultivar: { id: group.cultivar_id },
                disabled:
                  disabled.group && opts?.requestPolicy === 'network-only',
              },
              plant_row: {
                ...row,
                disabled:
                  disabled.row && opts?.requestPolicy === 'network-only',
              },
              date_planted: '2020-03-01',
              disabled: false,
            },
          })(),
        // the selects must not hide a copied ID of a disabled record
        PlantGroups: urqlResp({ plant_groups: [group] }),
        PlantRows: urqlResp({ plant_rows: [row] }),
        Rootstocks: urqlResp({ rootstocks: [] }),
        Graftings: urqlResp({ graftings: [] }),
        NextFreeLabelId: urqlResp({
          plants_next_free_label_id: [{ label_id: '00000002' }],
        }),
      }),
      executeMutation,
    },
  });
  return { modal, executeMutation };
}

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
    expect(getFieldValue(modal, 'Group')).toBe('Topaz.A');
    expect(getFieldValue(modal, 'Date eliminated')).toBe('');
  });

  it.each([
    ['active records', false, false, 'Topaz.A', 'Hillside > Row 1'],
    ['a disabled plant group', true, false, '', 'Hillside > Row 1'],
    ['a disabled plant row', false, true, 'Topaz.A', ''],
  ])(
    'copies only the active references of a plant with %s',
    async (_, group, row, groupName, rowName) => {
      const { modal } = await mountWithTemplate({ group, row });
      expect(getFieldValue(modal, 'Group')).toBe(groupName);
      expect(getFieldValue(modal, 'Row')).toBe(rowName);
      expect(getFieldValue(modal, 'Date planted')).toBe('2020-03-01');
    },
  );

  it('does not save the ID of a disabled plant row', async () => {
    const { modal, executeMutation } = await mountWithTemplate({
      group: false,
      row: true,
    });
    modal
      .getComponent(PlantLabelIdEdit)
      .vm.$emit('update:modelValue', '00000002');
    await flushPromises();
    await getButton(modal, 'Save').trigger('click');
    await flushPromises();

    expect(executeMutation).toHaveBeenCalledOnce();
    expect(executeMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: {
          entity: expect.objectContaining({
            label_id: '00000002',
            plant_group_id: 2,
            plant_row_id: null,
          }) as unknown,
        },
      }),
      expect.anything(),
    );
  });
});
