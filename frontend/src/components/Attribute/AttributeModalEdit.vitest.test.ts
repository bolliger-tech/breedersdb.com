import { describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import AttributeModalEdit from './AttributeModalEdit.vue';
import AttributeEnumOptionsInput from './AttributeEnumOptionsInput.vue';
import {
  addQuasarPlugins,
  getButton,
  makeAttribute,
  mockQueries,
  mountModal,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

describe('AttributeModalEdit', () => {
  // Attributions refer to the option by its ID, so a renamed option must keep it.
  it('updates a renamed option in place', async () => {
    const executeMutation = vi.fn(urqlResp());
    const modal = await mountModal(AttributeModalEdit, {
      props: {
        attribute: makeAttribute({
          name: 'Fruit shape',
          data_type: 'ENUM',
          validation_rule: null,
          enum_options: [
            {
              id: 11,
              label: 'round',
              position: 0,
              disabled: false,
              is_default: false,
            },
            {
              id: 12,
              label: 'oblong',
              position: 1,
              disabled: false,
              is_default: false,
            },
          ],
        }),
      },
      urqlMock: {
        executeQuery: mockQueries({
          UniqueQueryFor_attributes: urqlResp({ attributes: [] }),
          EnumOptionUsage: urqlResp(),
          AttributeHasAttributions: urqlResp(),
          AttributesCountFormsAndValues: urqlResp(),
        }),
        executeMutation,
      },
    });
    await modal
      .getComponent(AttributeEnumOptionsInput)
      .get('[placeholder="Option"]')
      .setValue('spherical');
    await getButton(modal, 'Save').trigger('click');
    await flushPromises();

    expect(executeMutation).toHaveBeenCalledOnce();
    expect(executeMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: expect.objectContaining({
          updateOptions: [
            {
              where: { id: { _eq: 11 } },
              _set: {
                label: 'spherical',
                position: 0,
                disabled: false,
                is_default: false,
              },
            },
            {
              where: { id: { _eq: 12 } },
              _set: {
                label: 'oblong',
                position: 1,
                disabled: false,
                is_default: false,
              },
            },
          ],
          deleteOptionIds: [],
          insertOptions: [],
        }),
      }),
      expect.anything(),
    );
  });
});
