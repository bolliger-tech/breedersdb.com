import { describe, it, expect } from 'vitest';
import AttributionFormModalEdit from './AttributionFormModalEdit.vue';
import AttributionFormPreview from './AttributionFormPreview.vue';
import {
  addQuasarPlugins,
  makeAttribute,
  mockQueries,
  mountModal,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

describe('AttributionFormModalEdit', () => {
  it('shows no field of a disabled attribute in the preview', async () => {
    const enabled = makeAttribute({ id: 1, name: 'Fruit count' });
    const disabled = makeAttribute({ id: 2, name: 'Vigor', disabled: true });
    const modal = await mountModal(AttributionFormModalEdit, {
      props: {
        attributionForm: {
          id: 1,
          name: 'Harvest',
          description: null,
          disabled: false,
          attribution_form_fields: [
            { id: 1, priority: 0, required: false, attribute: enabled },
            { id: 2, priority: 1, required: true, attribute: disabled },
          ],
        },
      },
      urqlMock: {
        executeQuery: mockQueries({
          Attributes: urqlResp({ attributes: [enabled] }),
          AttributionFormsCountAttributions: urqlResp(),
          UniqueQueryFor_attribution_forms: urqlResp({ attribution_forms: [] }),
        }),
      },
    });

    const preview = modal.getComponent(AttributionFormPreview);
    expect(preview.text()).toContain('Fruit count');
    expect(preview.text()).not.toContain('Vigor');
  });
});
