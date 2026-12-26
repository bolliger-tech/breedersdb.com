import { beforeEach, describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { LocalStorage } from 'quasar';
import PlantGroupPicker from './PlantGroupPicker.vue';
import {
  addQuasarPlugins,
  getButton,
  getField,
  mockQueries,
  mountAsync,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

async function mountPicker(group: { disabled: boolean }) {
  LocalStorage.set('breedersdb-plant-group-selector-input-method', 'label-id');
  const executeQuery = vi.fn(
    mockQueries({
      PlantGroupByPickedEntity: urqlResp({
        plant_groups: [{ id: 1, label_id: 'G00000001', ...group }],
      }),
    }),
  );
  const picker = await mountAsync(PlantGroupPicker, {
    props: { rejectDisabled: true },
    urqlMock: { executeQuery },
  });
  const { loadEntity } = picker.vm as unknown as {
    loadEntity: () => Promise<void>;
  };
  const field = getField(picker, 'Label ID');
  return {
    executeQuery,
    field,
    enterLabelId: async (labelId: string) => {
      await field.get('input').setValue(labelId);
      await field.get('input').trigger('keyup.enter');
      await flushPromises();
    },
    // the "Continue" button of the pages calls it
    continueToNextStep: async () => {
      await loadEntity();
      await flushPromises();
    },
    selectLabelType: async (label: string) => {
      await getButton(getField(picker, 'Label type'), label).trigger('click');
      await flushPromises();
    },
  };
}

describe('PlantGroupPicker', () => {
  beforeEach(() => {
    LocalStorage.clear();
  });

  it('does not look up a rejected label', async () => {
    const picker = await mountPicker({ disabled: false });
    await picker.enterLabelId('L00000001');
    expect(picker.field.text()).toContain(
      'This is a lot label. Scan a group label.',
    );
    await picker.continueToNextStep();
    expect(picker.executeQuery).not.toHaveBeenCalled();

    await picker.enterLabelId('G00000001');
    expect(picker.executeQuery).toHaveBeenCalledOnce();
  });

  it('clears the error of a disabled group when the label type changes', async () => {
    const picker = await mountPicker({ disabled: true });
    await picker.enterLabelId('1');
    expect(picker.field.text()).toContain("Disabled groups can't be used here");

    await picker.selectLabelType('Plant');
    expect(picker.field.get('input').element.value).toBe('1');
    expect(picker.field.text()).not.toContain(
      "Disabled groups can't be used here",
    );
  });
});
