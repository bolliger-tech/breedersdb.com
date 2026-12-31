import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { defineComponent } from 'vue';
import { QCard, QDialog, QInput } from 'quasar';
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
  mockPendingQueries,
  mount,
  type MockMutation,
} from 'src/utils/testHelpers';

addQuasarPlugins();

async function mountHeader({ id, name }: { id: 'new' | number; name: string }) {
  const { executeQuery, pending: checks } = mockPendingQueries<
    { where: { name: { _eq: string } } },
    { data: { analyses: { id: number }[] } }
  >();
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
    { urqlMock: { executeQuery, executeMutation }, plugins: [makeRouter()] },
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
    getInput,
    getTitle: () => wrapper.get('h1').text(),
    isOpen: () => dialog.props('show') as boolean,
    getDialogText: () => dialog.getComponent(QCard).text(),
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
    getCheckedNames: () =>
      checks.map(({ variables }) => variables.where.name._eq),
    answerChecks: async () => {
      for (const { variables, respond } of checks.splice(0)) {
        const isTaken = variables.where.name._eq === 'taken';
        await respond({ data: { analyses: isTaken ? [{ id: 99 }] : [] } });
      }
    },
  };
}

const newAnalysis = { id: 'new', name: '' } as const;
const savedAnalysis = { id: 5, name: 'old' };

describe('AnalyzeHeader', () => {
  it('saves a checked name once', async () => {
    const header = await mountHeader(newAnalysis);
    await header.enterName('free');
    await header.click('Save');
    expect(header.savedNames).toEqual([]);

    await header.answerChecks();

    expect(header.savedNames).toEqual(['free']);
    expect(header.isOpen()).toBe(false);
  });

  it.each([newAnalysis, savedAnalysis])(
    'saves nothing after a cancel during the check (id: $id)',
    async (analysis) => {
      const header = await mountHeader(analysis);
      await header.enterName('free');
      await header.click('Save');
      await header.click('Cancel');
      await header.answerChecks();

      expect(header.savedNames).toEqual([]);
      expect(header.isOpen()).toBe(false);
    },
  );

  it('saves nothing if the dialog is dismissed during the check', async () => {
    const header = await mountHeader(savedAnalysis);
    await header.enterName('free');
    await header.click('Save');
    await header.dismiss();
    await header.answerChecks();

    expect(header.savedNames).toEqual([]);
    expect(header.getTitle()).toBe('old');
  });

  it('discards a canceled save if the dialog is opened again', async () => {
    const header = await mountHeader(savedAnalysis);
    await header.enterName('free');
    await header.click('Save');
    await header.click('Cancel');
    await header.openDialog();
    await header.answerChecks();

    expect(header.savedNames).toEqual([]);
    expect(header.isOpen()).toBe(true);
    expect(header.getInput().element.value).toBe('old');
  });

  it('does not save a taken name entered during the check', async () => {
    const header = await mountHeader(savedAnalysis);
    await header.enterName('free');
    await header.click('Save');
    await header.enterName('taken');
    await header.answerChecks();
    await header.answerChecks();

    expect(header.savedNames).toEqual([]);
    expect(header.isOpen()).toBe(true);
    expect(header.getDialogText()).toContain('This name is already in use');
  });

  it.each(['free', 'taken'])(
    'saves a free name entered during the check of "%s"',
    async (firstName) => {
      const header = await mountHeader(savedAnalysis);
      await header.enterName(firstName);
      await header.click('Save');
      await header.enterName('other');
      await header.answerChecks();
      expect(header.savedNames).toEqual([]);
      expect(header.getCheckedNames()).toContain('other');

      await header.answerChecks();

      expect(header.savedNames).toEqual(['other']);
    },
  );

  it.each([newAnalysis, savedAnalysis])(
    'checks the typed name on a fast Enter (id: $id)',
    async (analysis) => {
      const header = await mountHeader(analysis);
      await header.enterName('free ');
      await header.pressEnter();
      expect(header.getCheckedNames()).toContain('free');

      await header.answerChecks();

      expect(header.savedNames).toEqual(['free']);
    },
  );

  it('checks a name typed right before the check ends', async () => {
    const header = await mountHeader(savedAnalysis);
    await header.enterName('free');
    await header.pressEnter();
    await header.enterName('other');
    await header.answerChecks();
    expect(header.savedNames).toEqual([]);

    await header.answerChecks();

    expect(header.savedNames).toEqual(['other']);
  });

  it('keeps the new name if a second rename is canceled', async () => {
    const header = await mountHeader(savedAnalysis);
    await header.enterName('free');
    await header.click('Save');
    await header.answerChecks();
    await header.openDialog();
    await header.enterName('other');
    await header.click('Cancel');

    expect(header.getTitle()).toBe('free');
  });
});
