import { afterEach, describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { captureException } from '@sentry/vue';
import { QItem, SessionStorage } from 'quasar';
import { makeSubject } from 'wonka';
import OrchardModalEdit from 'src/components/Orchard/OrchardModalEdit.vue';
import {
  addQuasarPlugins,
  getButton,
  getField,
  mockConsoleError,
  mockQueries,
  mountModal,
  urqlResp,
} from 'src/utils/testHelpers';

vi.mock('@sentry/vue', () => ({ captureException: vi.fn() }));

addQuasarPlugins();

// the save button remembers the last action
afterEach(() => SessionStorage.clear());

type CheckResponse = { data: { orchards: { id: number }[] } };

// Mounts the form of a new orchard. The check of its name waits for an answer.
async function mountNewOrchard(props: Record<string, unknown> = {}) {
  const checks: { name: string; answer: (r: CheckResponse) => void }[] = [];
  const executeMutation = vi.fn(
    urqlResp({ insert_orchards_one: { id: 1, name: 'saved' } }),
  );
  const modal = await mountModal(OrchardModalEdit, {
    props: { orchard: { name: '', disabled: false }, ...props },
    urqlMock: {
      executeQuery: mockQueries({
        UniqueQueryFor_orchards: (request) => {
          const { where } = request.variables as {
            where: { name: { _eq: string } };
          };
          const response = makeSubject<CheckResponse>();
          checks.push({
            name: where.name._eq,
            answer: (result) => response.next(result),
          });
          return response.source;
        },
      }),
      executeMutation,
    },
  });

  return {
    modal,
    executeMutation,
    enterName: async (name: string) => {
      const input = getField(modal, 'Name').get('input');
      await input.setValue(name);
      // skips the debounce of the input
      await input.trigger('change');
    },
    clickSave: async () => {
      await getButton(modal, 'Save').trigger('click');
      await flushPromises();
    },
    clickSaveAndPrint: async () => {
      await modal.get('.q-btn-dropdown__arrow-container').trigger('click');
      await flushPromises();
      // the menu is outside of the DOM tree of the modal
      await modal
        .findAllComponents(QItem)
        .find((item) => item.text() === 'Save & Print')!
        .trigger('click');
      await flushPromises();
    },
    answerCheck: async (name: string, result: 'free' | 'taken') => {
      const pending = checks.filter((check) => check.name === name);
      if (!pending.length) throw new Error(`No check of the name: ${name}`);
      const orchards = result === 'taken' ? [{ id: 99 }] : [];
      pending.forEach(({ answer }) => answer({ data: { orchards } }));
      await flushPromises();
    },
    isSaving: () => getButton(modal, 'Save').props('loading'),
  };
}

describe('EntityModalEdit', () => {
  it('does not save a taken value that was entered during the validation', async () => {
    const { modal, executeMutation, enterName, clickSave, answerCheck } =
      await mountNewOrchard();
    await enterName('first');
    await clickSave();
    await enterName('second');
    await answerCheck('first', 'free');
    expect(executeMutation).not.toHaveBeenCalled();

    await answerCheck('second', 'taken');

    expect(executeMutation).not.toHaveBeenCalled();
    expect(getField(modal, 'Name').text()).toContain(
      'This name is already in use.',
    );
  });

  it('saves another free value that was entered during the validation, after its check', async () => {
    const { executeMutation, enterName, clickSave, answerCheck, isSaving } =
      await mountNewOrchard();
    await enterName('first');
    await clickSave();
    await enterName('second');
    await answerCheck('first', 'free');
    expect(executeMutation).not.toHaveBeenCalled();
    expect(isSaving()).toBe(true);

    await answerCheck('second', 'free');

    expect(executeMutation).toHaveBeenCalledOnce();
    expect(executeMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: { entity: { name: 'second', disabled: false } },
      }),
      expect.anything(),
    );
    expect(isSaving()).toBe(false);
  });

  it('does not save if the form is closed during the validation', async () => {
    const logError = mockConsoleError();
    const { modal, executeMutation, enterName, clickSave } =
      await mountNewOrchard();
    await enterName('first');
    await clickSave();

    modal.unmount();
    await flushPromises();

    expect(executeMutation).not.toHaveBeenCalled();
    expect(logError).not.toHaveBeenCalled();
    expect(captureException).not.toHaveBeenCalled();
  });

  it('does not print if the form is closed during the validation', async () => {
    const makeLabel = vi.fn(() => Promise.resolve('label'));
    const { modal, enterName, clickSaveAndPrint } = await mountNewOrchard({
      makeLabel,
    });
    await enterName('first');
    await clickSaveAndPrint();

    modal.unmount();
    await flushPromises();

    expect(makeLabel).not.toHaveBeenCalled();
  });
});
