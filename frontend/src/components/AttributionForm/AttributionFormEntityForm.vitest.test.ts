import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { QCheckbox, QSelect } from 'quasar';
import AttributionFormEntityForm from './AttributionFormEntityForm.vue';
import AttributionFormSortableAttributeSelect from './AttributionFormSortableAttributeSelect.vue';
import {
  addQuasarPlugins,
  makeAttribute,
  mockQueries,
  mountEntityForm,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

describe('AttributionFormEntityForm', () => {
  it('marks and locks the field of a disabled attribute', async () => {
    const enabled = makeAttribute({ id: 1, name: 'Fruit count' });
    const disabled = makeAttribute({ id: 2, name: 'Vigor', disabled: true });
    const form = mountEntityForm(AttributionFormEntityForm, {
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
          UniqueQueryFor_attribution_forms: urqlResp({ attribution_forms: [] }),
        }),
      },
    });
    await flushPromises();

    const fields = form
      .findAllComponents(AttributionFormSortableAttributeSelect)
      .map((field) => ({
        attribute: field.get('input').element.value,
        hasBadge: field.text().includes('Disabled'),
        attributeLocked: field.getComponent(QSelect).props('disable'),
        requiredLocked: field.getComponent(QCheckbox).props('disable'),
      }));
    expect(fields).toEqual([
      {
        attribute: 'Fruit count',
        hasBadge: false,
        attributeLocked: false,
        requiredLocked: false,
      },
      {
        attribute: 'Vigor',
        hasBadge: true,
        attributeLocked: true,
        requiredLocked: true,
      },
    ]);
  });
});
