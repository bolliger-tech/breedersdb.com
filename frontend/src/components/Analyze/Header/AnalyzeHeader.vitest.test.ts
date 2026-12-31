import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { defineComponent } from 'vue';
import { QDialog, QForm, QInput } from 'quasar';
import { fromValue } from 'wonka';
import AnalyzeHeader from './AnalyzeHeader.vue';
import AnalyzeHeaderMoreMenu from './AnalyzeHeaderMoreMenu.vue';
import { useExplainFilters } from '../useExplainFilters';
import { BaseTable } from 'src/components/Analyze/Filter/filterNode';
import {
  addQuasarPlugins,
  getButton,
  makeRouter,
  mount,
  urqlResp,
  waitPromise,
  type MockMutation,
  type MockQuery,
} from 'src/utils/testHelpers';

addQuasarPlugins();

async function mountHeader(
  { id, name }: { id: 'new' | number; name: string },
  nameCheck: MockQuery = urqlResp({ analyses: [] }), // every name is free
) {
  const savedNames: string[] = [];
  const executeMutation: MockMutation = ({ variables }) => {
    const { name } = variables as { name: string };
    savedNames.push(name);
    const analysis = { id: 5, name, note: null, visible_columns: null };
    return fromValue({
      data: { insert_analyses_one: analysis, update_analyses_by_pk: analysis },
    });
  };

  const wrapper = mount(
    defineComponent({
      components: { AnalyzeHeader },
      setup() {
        useExplainFilters().provide();
        return {
          headerProps: {
            analysisId: id,
            name,
            note: null,
            baseTable: BaseTable.Plants,
            baseFilter: undefined,
            attributionFilter: undefined,
            visibleColumns: undefined,
            initialData: { id, name, note: null },
          },
        };
      },
      template: '<AnalyzeHeader v-bind="headerProps" />',
    }),
    {
      urqlMock: { executeQuery: nameCheck, executeMutation },
      plugins: [makeRouter()],
    },
  );

  // the first dialog confirms the deletion
  const dialog = wrapper.findAllComponents(QDialog)[1]!;
  const getInput = () => dialog.getComponent(QInput).get('input');

  async function openDialog() {
    wrapper.getComponent(AnalyzeHeaderMoreMenu).vm.$emit('rename');
    await flushPromises();
  }

  await openDialog();

  return {
    savedNames,
    openDialog,
    getTitle: () => wrapper.get('h1').text(),
    hasForm: () => dialog.findComponent(QForm).exists(),
    getEnteredName: () => getInput().element.value,
    cancel: async () => {
      // The click leaves the input.
      await getInput().trigger('focusin');
      await getInput().trigger('change');
      await getInput().trigger('focusout');
      await waitPromise(0);
      await getButton(dialog, 'Cancel').trigger('click');
      await flushPromises();
    },
    // Quasar closes the dialog this way on Escape and on a click outside
    dismiss: async () => {
      dialog.vm.$emit('update:modelValue', false);
      await flushPromises();
    },
    // Leaves the name in the debounce of the input.
    enterName: async (value: string) => {
      getInput().element.value = value;
      await getInput().trigger('input');
    },
    // Sends the events of a browser.
    pressEnter: async () => {
      await getInput().trigger('change');
      await dialog.getComponent(QForm).trigger('submit');
      await flushPromises();
    },
  };
}

const newAnalysis = { id: 'new', name: '' } as const;
const savedAnalysis = { id: 5, name: 'old' };

describe('AnalyzeHeader', () => {
  it.each([newAnalysis, savedAnalysis])(
    'saves a name typed right before Enter (id: $id)',
    async (analysis) => {
      const header = await mountHeader(analysis);
      await header.enterName('typed');
      await header.pressEnter();

      expect(header.savedNames).toEqual(['typed']);
    },
  );

  it('discards the entered name if the dialog is dismissed', async () => {
    const header = await mountHeader(savedAnalysis);
    await header.enterName('typed');
    await header.dismiss();
    expect(header.getTitle()).toBe('old');

    await header.openDialog();

    expect(header.getEnteredName()).toBe('old');
  });

  it('saves nothing if the dialog is canceled during the name check', async () => {
    const header = await mountHeader(savedAnalysis, urqlResp());
    await header.enterName('typed');
    await header.pressEnter();
    await header.cancel();
    await waitPromise(400); // the form is removed after the closing animation

    expect(header.hasForm()).toBe(false);
    expect(header.savedNames).toEqual([]);
    expect(header.getTitle()).toBe('old');
  });

  it('keeps the new name if a second rename is canceled', async () => {
    const header = await mountHeader(savedAnalysis);
    await header.enterName('first');
    await header.pressEnter();
    await header.openDialog();
    await header.enterName('second');
    await header.cancel();

    expect(header.savedNames).toEqual(['first']);
    expect(header.getTitle()).toBe('first');
  });
});
