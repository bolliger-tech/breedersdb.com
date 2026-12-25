import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { CombinedError } from '@urql/vue';
import { fromValue, makeSubject } from 'wonka';
import PollenEntityForm, {
  type PollenEntityFormProps,
} from './PollenEntityForm.vue';
import CultivarSelect from 'src/components/Cultivar/CultivarSelect.vue';
import {
  addQuasarPlugins,
  mockQueries,
  mountEntityForm,
  motherPlantsCount,
  startValidation,
  urqlResp,
  type MockQuery,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const cultivar = { id: 1, display_name: 'Topaz' };
const otherCultivar = { id: 2, display_name: 'Gala' };

const newPollen = {
  name: 'Pollen',
  cultivar_id: cultivar.id,
  date_harvested: null,
  note: null,
};
const savedPollen = { ...newPollen, id: 10 };

const IMMUTABLE_CULTIVAR_MESSAGE =
  'Cultivar cannot be changed, once the pollen is used in a mother plant.';
const LOAD_ERROR_MESSAGE =
  "Failed to load the pollen's mother plants, therefore the cultivar can't be changed.";

// without `count`, the test fails if the form queries it
async function mountForm(
  pollen: PollenEntityFormProps['pollen'],
  count?: MockQuery,
) {
  const form = mountEntityForm(PollenEntityForm, {
    props: { pollen },
    urqlMock: {
      executeQuery: mockQueries({
        Cultivars: urqlResp({ cultivars: [cultivar, otherCultivar] }),
        UniqueQueryFor_pollen: urqlResp({ pollen: [] }),
        ...(count && { MotherPlantsCount: count }),
      }),
    },
  });
  await flushPromises();

  const select = form.getComponent(CultivarSelect);
  return {
    changeCultivar: async ({ id }: { id: number }) => {
      select.vm.$emit('update:modelValue', id);
      await flushPromises();
    },
    validate: () => startValidation(form),
    cultivarText: () => select.text(),
  };
}

const failed = urqlResp(new CombinedError({ graphQLErrors: ['failed'] }));

describe('PollenEntityForm', () => {
  it.each([
    ['accepts', 0, true],
    ['rejects', 1, false],
  ])(
    '%s a changed cultivar once %i mother plants are loaded',
    async (_, count, isValid) => {
      const response = makeSubject<{ data: unknown }>();
      const form = await mountForm(savedPollen, () => response.source);
      await form.changeCultivar(otherCultivar);
      const validation = await form.validate();
      expect(validation.result).toBe('pending');

      response.next({ data: motherPlantsCount(count) });
      await flushPromises();
      expect(validation.result).toBe(isValid);
      expect(form.cultivarText().includes(IMMUTABLE_CULTIVAR_MESSAGE)).toBe(
        !isValid,
      );
    },
  );

  it('validates a changed cultivar with the refreshed instead of the cached number of mother plants', async () => {
    const response = makeSubject<{ data: unknown; stale: boolean }>();
    const form = await mountForm(savedPollen, () => response.source);
    response.next({ data: motherPlantsCount(0), stale: true });
    await form.changeCultivar(otherCultivar);
    const validation = await form.validate();
    expect(validation.result).toBe('pending');

    response.next({ data: motherPlantsCount(1), stale: false });
    await flushPromises();
    expect(validation.result).toBe(false);
    expect(form.cultivarText()).toContain(IMMUTABLE_CULTIVAR_MESSAGE);
  });

  it('accepts only the saved cultivar if the mother plants fail to load', async () => {
    const form = await mountForm(savedPollen, failed);
    await form.changeCultivar(otherCultivar);
    expect((await form.validate()).result).toBe(false);
    expect(form.cultivarText()).toContain(LOAD_ERROR_MESSAGE);

    await form.changeCultivar(cultivar);
    expect((await form.validate()).result).toBe(true);
    expect(form.cultivarText()).not.toContain(LOAD_ERROR_MESSAGE);
  });

  it.each<[string, MockQuery]>([
    ['loading', urqlResp()],
    ['refreshed', () => fromValue({ data: motherPlantsCount(1), stale: true })],
    ['failed', failed],
    ['loaded', urqlResp(motherPlantsCount(1))],
  ])(
    'accepts the saved cultivar while the mother plants are %s',
    async (_, count) => {
      const form = await mountForm(savedPollen, count);
      expect((await form.validate()).result).toBe(true);
    },
  );

  it('accepts any cultivar for new pollen', async () => {
    const form = await mountForm(newPollen);
    await form.changeCultivar(otherCultivar);
    expect((await form.validate()).result).toBe(true);
  });
});
