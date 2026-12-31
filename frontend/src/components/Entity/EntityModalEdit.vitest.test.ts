import { afterEach, describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { captureException } from '@sentry/vue';
import { QItem, SessionStorage } from 'quasar';
import OrchardModalEdit from 'src/components/Orchard/OrchardModalEdit.vue';
import {
  addQuasarPlugins,
  getButton,
  getField,
  mockConsoleError,
  mockPendingQueries,
  mockQueries,
  mountModal,
  typeText,
  urqlResp,
  waitPromise,
} from 'src/utils/testHelpers';

vi.mock('@sentry/vue', () => ({ captureException: vi.fn() }));

addQuasarPlugins();

// the save button remembers the last action
afterEach(() => SessionStorage.clear());

// Mounts the form of a new orchard. The check of its name waits for a response.
async function mountNewOrchard(props: Record<string, unknown> = {}) {
  const { executeQuery, requests: checks } = mockPendingQueries<
    { where: { name: { _eq: string } } },
    { data: { orchards: { id: number }[] } }
  >();
  const executeMutation = vi.fn(
    urqlResp({ insert_orchards_one: { id: 1, name: 'saved' } }),
  );
  const modal = await mountModal(OrchardModalEdit, {
    props: { orchard: { name: '', disabled: false }, ...props },
    urqlMock: {
      executeQuery: mockQueries({
        UniqueQueryFor_orchards: executeQuery,
      }),
      executeMutation,
    },
  });

  const isSaving = () => getButton(modal, 'Save').props('loading');
  const respondToChecks = async (name: string, result: 'free' | 'taken') => {
    const orchards = result === 'taken' ? [{ id: 99 }] : [];
    for (const { variables, respond } of checks) {
      if (variables.where.name._eq === name) {
        await respond({ data: { orchards } });
      }
    }
  };

  return {
    modal,
    executeMutation,
    typeName: (name: string) =>
      typeText(getField(modal, 'Name').get('input'), name),
    enterName: (name: string) =>
      getField(modal, 'Name').get('input').setValue(name),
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
    respondToChecks,
    // the input and the save each start a check, at different times
    respondUntilSaveEnds: (name: string, result: 'free' | 'taken') =>
      vi.waitFor(async () => {
        await respondToChecks(name, result);
        expect(isSaving()).toBe(false);
      }),
    isSaving,
  };
}

describe('EntityModalEdit', () => {
  it('does not save a taken value that was entered during the validation', async () => {
    const {
      modal,
      executeMutation,
      enterName,
      clickSave,
      respondToChecks,
      respondUntilSaveEnds,
    } = await mountNewOrchard();
    await enterName('first');
    await clickSave();
    await enterName('second');
    await respondToChecks('first', 'free');
    expect(executeMutation).not.toHaveBeenCalled();

    await respondUntilSaveEnds('second', 'taken');

    expect(executeMutation).not.toHaveBeenCalled();
    expect(getField(modal, 'Name').text()).toContain(
      'This name is already in use.',
    );
  });

  // The focus moves to the invalid field. What the user goes on typing for
  // another field ends up in there, so it must not be saved.
  it('stops the save at an invalid value, even if it was changed during the validation', async () => {
    const {
      executeMutation,
      enterName,
      clickSave,
      respondToChecks,
      respondUntilSaveEnds,
    } = await mountNewOrchard();
    await enterName('first');
    await clickSave();
    await enterName('second');
    await respondToChecks('first', 'taken');

    await respondUntilSaveEnds('second', 'free');

    expect(executeMutation).not.toHaveBeenCalled();
  });

  it('saves another free value that was entered during the validation, after its check', async () => {
    const {
      executeMutation,
      enterName,
      clickSave,
      respondToChecks,
      respondUntilSaveEnds,
      isSaving,
    } = await mountNewOrchard();
    await enterName('first');
    await clickSave();
    await enterName('second');
    await respondToChecks('first', 'free');
    expect(executeMutation).not.toHaveBeenCalled();
    expect(isSaving()).toBe(true);

    await respondUntilSaveEnds('second', 'free');

    expect(executeMutation).toHaveBeenCalledOnce();
    expect(executeMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: { entity: { name: 'second', disabled: false } },
      }),
      expect.anything(),
    );
    expect(isSaving()).toBe(false);
  });

  it('saves the text that was typed right before the validation ended', async () => {
    const {
      executeMutation,
      enterName,
      typeName,
      clickSave,
      respondToChecks,
      respondUntilSaveEnds,
    } = await mountNewOrchard();
    await enterName('first');
    await clickSave();
    await typeName('sec');
    await respondToChecks('first', 'free');
    // goes on typing while the save waits for the debounce
    await waitPromise(200);
    // leaving the field removes the space
    await typeName('second ');
    await waitPromise(250);
    expect(executeMutation).not.toHaveBeenCalled();

    await respondUntilSaveEnds('second', 'free');

    expect(executeMutation).toHaveBeenCalledOnce();
    expect(executeMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: { entity: { name: 'second', disabled: false } },
      }),
      expect.anything(),
    );
  });

  it('does not save if the form is closed right after typing', async () => {
    const {
      modal,
      executeMutation,
      enterName,
      typeName,
      clickSave,
      respondToChecks,
    } = await mountNewOrchard();
    await enterName('first');
    await clickSave();
    await typeName('second');
    await respondToChecks('first', 'free');

    modal.unmount();
    await waitPromise(500);

    expect(executeMutation).not.toHaveBeenCalled();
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
