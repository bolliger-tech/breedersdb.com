import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { defineComponent } from 'vue';
import { QDialog, QInput } from 'quasar';
import { fromValue } from 'wonka';
import AnalyzeHeader from './AnalyzeHeader.vue';
import AnalyzeHeaderMoreMenu from './AnalyzeHeaderMoreMenu.vue';
import AnalyzeHeaderNameDialog from './AnalyzeHeaderNameDialog.vue';
import { useExplainFilters } from '../useExplainFilters';
import { BaseTable } from 'src/components/Analyze/Filter/filterNode';
import {
  addQuasarPlugins,
  getButton,
  makeRouter,
  mount,
  urqlResp,
  type MockMutation,
} from 'src/utils/testHelpers';

addQuasarPlugins();

// Every name is free.
async function mountHeader({ id, name }: { id: 'new' | number; name: string }) {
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
      urqlMock: { executeQuery: urqlResp({ analyses: [] }), executeMutation },
      plugins: [makeRouter()],
    },
  );

  const dialog = wrapper.getComponent(AnalyzeHeaderNameDialog);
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
    getEnteredName: () => getInput().element.value,
    click: async (label: string) => {
      await getButton(dialog, label).trigger('click');
      await flushPromises();
    },
    // Quasar closes the dialog this way on Escape and on a click outside
    dismiss: async () => {
      dialog.getComponent(QDialog).vm.$emit('update:modelValue', false);
      await flushPromises();
    },
    // Does not send the change event, as a browser while the user types.
    enterName: async (value: string) => {
      getInput().element.value = value;
      await getInput().trigger('input');
    },
    pressEnter: async () => {
      await getInput().trigger('keydown', { key: 'Enter' });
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

  it('keeps the new name if a second rename is canceled', async () => {
    const header = await mountHeader(savedAnalysis);
    await header.enterName('first');
    await header.click('Save');
    await header.openDialog();
    await header.enterName('second');
    await header.click('Cancel');

    expect(header.savedNames).toEqual(['first']);
    expect(header.getTitle()).toBe('first');
  });
});
