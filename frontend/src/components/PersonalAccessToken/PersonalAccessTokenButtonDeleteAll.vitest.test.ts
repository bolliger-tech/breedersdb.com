import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import type * as Quasar from 'quasar';
import { QCard, type QNotifyCreateOptions } from 'quasar';
import PersonalAccessTokenButtonDeleteAll from './PersonalAccessTokenButtonDeleteAll.vue';
import BaseGraphqlError from 'src/components/Base/BaseGraphqlError.vue';
import {
  addQuasarPlugins,
  getButton,
  mount,
  setLocale,
  urqlFailure,
  urqlResp,
  type MockMutation,
} from 'src/utils/testHelpers';

addQuasarPlugins();

const notify = vi.fn<(opts: QNotifyCreateOptions) => void>();

vi.mock('quasar', async (importOriginal) => ({
  ...(await importOriginal<typeof Quasar>()),
  useQuasar: () => ({ notify }),
}));

const userId = 2;

describe('PersonalAccessTokenButtonDeleteAll', () => {
  let wrapper: VueWrapper;

  beforeEach(() => {
    notify.mockReset();
  });

  afterEach(() => {
    wrapper.unmount();
  });

  async function openDialog(response: MockMutation, label: string) {
    const executeMutation = vi.fn(response);
    wrapper = mount(PersonalAccessTokenButtonDeleteAll, {
      props: { userId, email: 'other@example.com' },
      urqlMock: { executeMutation },
    });
    await getButton(wrapper, label).trigger('click');
    return executeMutation;
  }

  async function confirm(label: string) {
    await getButton(wrapper.getComponent(QCard), label).trigger('click');
    await flushPromises();
  }

  const isDialogOpen = () => wrapper.findComponent(QCard).exists();

  it('names the user and deletes nothing before the confirmation', async () => {
    const executeMutation = await openDialog(urqlResp(), 'Delete all tokens');

    expect(wrapper.getComponent(QCard).text()).toContain('other@example.com');
    expect(executeMutation).not.toHaveBeenCalled();
  });

  it.each([
    ['en-US', 'Delete all tokens', 0, 'There were no tokens to delete.'],
    ['en-US', 'Delete all tokens', 1, '1 token deleted.'],
    ['en-US', 'Delete all tokens', 3, '3 tokens deleted.'],
    ['de-CH', 'Alle Token löschen', 0, 'Es gab keine Token zu löschen.'],
    ['de-CH', 'Alle Token löschen', 1, '1 Token gelöscht.'],
    ['de-CH', 'Alle Token löschen', 3, '3 Token gelöscht.'],
  ] as const)(
    'closes and says in %s how many tokens were deleted (%s: %i)',
    async (locale, label, count, message) => {
      setLocale(locale);
      const executeMutation = await openDialog(
        urqlResp({ delete_user_tokens: { affected_rows: count } }),
        label,
      );
      await confirm(label);

      expect(executeMutation.mock.lastCall?.[0].variables).toEqual({ userId });
      expect(notify).toHaveBeenCalledWith(expect.objectContaining({ message }));
      expect(isDialogOpen()).toBe(false);
    },
  );

  it('shows the error if the deletion fails', async () => {
    await openDialog(urqlFailure(), 'Delete all tokens');
    await confirm('Delete all tokens');

    expect(wrapper.getComponent(BaseGraphqlError).text()).toContain('failed');
    expect(notify).not.toHaveBeenCalled();
  });
});
