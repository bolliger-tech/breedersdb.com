import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { CombinedError } from '@urql/vue';
import { makeSubject } from 'wonka';
import CrossingEntityForm, {
  type CrossingEntityFormProps,
} from './CrossingEntityForm.vue';
import {
  addQuasarPlugins,
  getField,
  mountEntityForm,
  mockQueries,
  urqlResp,
  type MockQuery,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const mother = { id: 1, display_name: 'Mother' };
const father = { id: 2, display_name: 'Father' };
const newCrossing = {
  name: 'Cross',
  mother_cultivar_id: mother.id,
  father_cultivar_id: father.id,
  note: null,
};
const savedCrossing = { ...newCrossing, id: 10 };
const withoutPollen = { id: 20, plant_id: 30, pollen_id: null };
const withPollen = { id: 21, plant_id: 31, pollen_id: 40 };

const RELIED_ON_MESSAGE =
  "Mother plants rely on this crossing, therefore the value can't be changed.";
const LOAD_ERROR_MESSAGE =
  "Failed to load the crossing's mother plants, therefore the value can't be changed.";

// without `motherPlants`, the test fails if the form queries them
async function mountForm(
  crossing: CrossingEntityFormProps['crossing'],
  motherPlants?: MockQuery,
) {
  const form = mountEntityForm(CrossingEntityForm, {
    props: { crossing },
    urqlMock: {
      executeQuery: mockQueries({
        Cultivars: urqlResp({ cultivars: [mother, father] }),
        CrossingCultivarAcronyms: urqlResp({ cultivars: [] }),
        ...(motherPlants && { MotherPlants: motherPlants }),
      }),
    },
  });
  await flushPromises();

  const parent = (label: string) => {
    const field = getField(form, label);
    return {
      state: () => {
        const { value, disabled } = field.get('input').element;
        return { value, disabled };
      },
      text: () => field.text(),
    };
  };
  return {
    mother: parent('Mother Cultivar'),
    father: parent('Father Cultivar'),
  };
}

const lockedMother = { value: 'Mother', disabled: true };
const lockedFather = { value: 'Father', disabled: true };
const editableMother = { value: 'Mother', disabled: false };
const editableFather = { value: 'Father', disabled: false };

describe('CrossingEntityForm', () => {
  it('locks the saved parents until the mother plants are loaded', async () => {
    const response = makeSubject<{ data: unknown }>();
    const form = await mountForm(savedCrossing, () => response.source);
    expect(form.mother.state()).toEqual(lockedMother);
    expect(form.father.state()).toEqual(lockedFather);

    response.next({ data: { mother_plants: [] } });
    await flushPromises();
    expect(form.mother.state()).toEqual(editableMother);
    expect(form.father.state()).toEqual(editableFather);
  });

  it('locks the saved parents while cached mother plants are refreshed', async () => {
    const response = makeSubject<{ data: unknown; stale: boolean }>();
    const form = await mountForm(savedCrossing, () => response.source);

    response.next({ data: { mother_plants: [] }, stale: true });
    await flushPromises();
    expect(form.mother.state()).toEqual(lockedMother);
    expect(form.father.state()).toEqual(lockedFather);

    response.next({ data: { mother_plants: [withPollen] }, stale: false });
    await flushPromises();
    expect(form.mother.state()).toEqual(lockedMother);
    expect(form.mother.text()).toContain(RELIED_ON_MESSAGE);
    expect(form.father.state()).toEqual(lockedFather);
    expect(form.father.text()).toContain(RELIED_ON_MESSAGE);
  });

  it('keeps the saved parents locked if the mother plants fail to load', async () => {
    const form = await mountForm(
      savedCrossing,
      urqlResp(new CombinedError({ graphQLErrors: ['failed'] })),
    );
    expect(form.mother.state()).toEqual(lockedMother);
    expect(form.mother.text()).toContain(LOAD_ERROR_MESSAGE);
    expect(form.father.state()).toEqual(lockedFather);
    expect(form.father.text()).toContain(LOAD_ERROR_MESSAGE);
  });

  it('locks only the mother if no mother plant has pollen', async () => {
    const form = await mountForm(
      savedCrossing,
      urqlResp({ mother_plants: [withoutPollen] }),
    );
    expect(form.mother.state()).toEqual(lockedMother);
    expect(form.mother.text()).toContain(RELIED_ON_MESSAGE);
    expect(form.father.state()).toEqual(editableFather);
    expect(form.father.text()).not.toContain(RELIED_ON_MESSAGE);
  });

  it('locks the father once a mother plant has pollen', async () => {
    const form = await mountForm(
      savedCrossing,
      urqlResp({ mother_plants: [withoutPollen, withPollen] }),
    );
    expect(form.father.state()).toEqual(lockedFather);
    expect(form.father.text()).toContain(RELIED_ON_MESSAGE);
  });

  it('does not lock a parent that is not set while the mother plants are unknown', async () => {
    const form = await mountForm(
      { ...savedCrossing, father_cultivar_id: null },
      urqlResp(),
    );
    expect(form.mother.state()).toEqual(lockedMother);
    expect(form.father.state()).toEqual({ value: '', disabled: false });
  });

  it('does not lock the parents of a new crossing', async () => {
    const form = await mountForm(newCrossing);
    expect(form.mother.state()).toEqual(editableMother);
    expect(form.father.state()).toEqual(editableFather);
  });
});
