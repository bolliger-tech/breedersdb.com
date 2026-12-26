import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { delay, pipe } from 'wonka';
import MotherPlantEntityForm from './MotherPlantEntityForm.vue';
import CrossingSelect from 'src/components/Crossing/CrossingSelect.vue';
import {
  addQuasarPlugins,
  getField,
  mockQueries,
  mountEntityForm,
  startValidation,
  urqlResp,
  waitPromise,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const mother = { id: 1, display_name: 'Lot 1.001' };
const father = { id: 2, display_name: 'Lot 2.001' };
const withoutFather = {
  id: 1,
  name: 'AxOpen',
  mother_cultivar: mother,
  father_cultivar: null,
};
const withFather = {
  id: 2,
  name: 'AxB',
  mother_cultivar: mother,
  father_cultivar: father,
};

const NO_FATHER_MESSAGE =
  'The crossing must have a father cultivar before pollen can be assigned to its mother plants.';

describe('MotherPlantEntityForm', () => {
  it('rejects pollen until the crossing has a father cultivar', async () => {
    const form = mountEntityForm(MotherPlantEntityForm, {
      props: {
        motherPlant: {
          id: 1,
          name: 'Mother plant 1',
          crossing_id: withoutFather.id,
          plant_id: 1,
          date_impregnated: null,
          pollen_id: 1,
          numb_flowers: null,
          numb_fruits: null,
          date_fruits_harvested: null,
          numb_seeds: null,
          note: null,
        },
      },
      urqlMock: {
        executeQuery: mockQueries({
          // the form is only told about crossings that arrive after the mount
          Crossings: () =>
            pipe(
              urqlResp({ crossings: [withoutFather, withFather] })(),
              delay(0),
            ),
          Plants: urqlResp({
            plants: [
              {
                id: 1,
                label_id: '00000001',
                disabled: false,
                plant_group: {
                  id: 1,
                  cultivar: mother,
                },
              },
            ],
          }),
          Pollen: urqlResp({
            pollen: [{ id: 1, name: 'Pollen 1', cultivar: father }],
          }),
          UniqueQueryFor_mother_plants: urqlResp({ mother_plants: [] }),
        }),
      },
    });
    await waitPromise(0);
    await flushPromises();
    expect((await startValidation(form)).result).toBe(false);
    expect(getField(form, 'Pollen').text()).toContain(NO_FATHER_MESSAGE);

    form
      .getComponent(CrossingSelect)
      .vm.$emit('update:modelValue', withFather.id);
    // the crossings are queried again
    await waitPromise(0);
    await flushPromises();
    expect(getField(form, 'Pollen').text()).not.toContain(NO_FATHER_MESSAGE);
    expect((await startValidation(form)).result).toBe(true);
  });
});
