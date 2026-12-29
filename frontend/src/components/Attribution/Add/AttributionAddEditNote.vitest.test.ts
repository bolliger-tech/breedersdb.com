import { afterEach, describe, it, expect, vi } from 'vitest';
import { enableAutoUnmount, flushPromises } from '@vue/test-utils';
import { installQuasarPlugin } from '@quasar/quasar-app-extension-testing-unit-vitest';
import { Notify, QCard } from 'quasar';
import AttributionAddEditNote from './AttributionAddEditNote.vue';
import BaseGraphqlError from 'src/components/Base/BaseGraphqlError.vue';
import {
  getButton,
  mount,
  urqlFailure,
  urqlResp,
  type MockMutation,
} from 'src/utils/testHelpers';

installQuasarPlugin({ plugins: { Notify } });

// an open dialog has a timer that fails if it fires after the test file is done
enableAutoUnmount(afterEach);

async function confirmDelete(executeMutation: MockMutation) {
  const note = mount(AttributionAddEditNote, {
    props: { attributionId: 1 },
    urqlMock: { executeMutation },
  });
  const notify = vi.spyOn(note.vm.$q, 'notify').mockReturnValue(() => {});
  await getButton(note, 'Delete Attribution').trigger('click');
  const dialog = note.getComponent(QCard);
  await getButton(dialog, 'Delete Attribution').trigger('click');
  await flushPromises();
  return { note, dialog, notify };
}

describe('AttributionAddEditNote', () => {
  it('shows the error and reports no deletion if the delete fails', async () => {
    const { note, dialog, notify } = await confirmDelete(urqlFailure());

    expect(dialog.getComponent(BaseGraphqlError).text()).toContain('failed');
    expect(notify).not.toHaveBeenCalled();
    expect(note.emitted('deleted')).toBeUndefined();
  });

  it('reports the deletion if the delete succeeds', async () => {
    const { note, notify } = await confirmDelete(urqlResp({}));

    expect(notify).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        type: 'positive',
        message: 'Attribution deleted.',
      }),
    );
    expect(note.emitted('deleted')).toHaveLength(1);
  });
});
