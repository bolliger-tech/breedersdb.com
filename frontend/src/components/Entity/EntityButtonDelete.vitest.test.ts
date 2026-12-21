import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import { QBtn, QCard } from 'quasar';
import { CombinedError } from '@urql/core';
import EntityButtonDelete from './EntityButtonDelete.vue';
import BaseGraphqlError from 'src/components/Base/BaseGraphqlError.vue';
import { addQuasarPlugins } from 'src/utils/testHelpers';
import { i18n } from 'src/boot/i18n';

addQuasarPlugins();

const foreignKeyError = new CombinedError({
  graphQLErrors: [
    'Foreign key violation. update or delete on table "orchards" violates foreign key constraint "plant_rows_orchard_id_fkey" on table "plant_rows"',
  ],
});

const blockedMessage =
  'This orchard cannot be deleted because some rows depend on it. Delete the rows first.';

const customConfirmation = 'Custom confirmation?';

async function openDialog(options: {
  error?: CombinedError;
  slotMessage?: string;
}) {
  const wrapper = mount(EntityButtonDelete, {
    props: { error: options.error },
    slots: options.slotMessage
      ? { message: `<p>${options.slotMessage}</p>` }
      : {},
    global: { plugins: [i18n] },
  });
  await wrapper.getComponent(QBtn).trigger('click');
  const card = wrapper.getComponent(QCard);
  const buttonLabels = card.findAllComponents(QBtn).map((btn) => btn.text());
  return { card, buttonLabels };
}

describe('EntityButtonDelete', () => {
  it('shows the foreign key error in place of a filled message slot', async () => {
    const { card, buttonLabels } = await openDialog({
      error: foreignKeyError,
      slotMessage: customConfirmation,
    });

    expect(card.text()).toContain(blockedMessage);
    expect(card.text()).not.toContain(customConfirmation);
    expect(buttonLabels).toEqual(['OK']);
  });

  it('shows the foreign key error with the default message slot', async () => {
    const { card, buttonLabels } = await openDialog({ error: foreignKeyError });

    expect(card.text()).toContain(blockedMessage);
    expect(card.text()).not.toContain('Are you sure');
    expect(buttonLabels).toEqual(['OK']);
  });

  it('shows a filled message slot and the delete button without error', async () => {
    const { card, buttonLabels } = await openDialog({
      slotMessage: customConfirmation,
    });

    expect(card.text()).toContain(customConfirmation);
    expect(buttonLabels).toEqual(['Cancel', 'Delete']);
  });

  it('shows a filled message slot and the generic error for other errors', async () => {
    const { card, buttonLabels } = await openDialog({
      error: new CombinedError({ graphQLErrors: ['Something else failed'] }),
      slotMessage: customConfirmation,
    });

    expect(card.text()).toContain(customConfirmation);
    expect(card.text()).not.toContain(blockedMessage);
    expect(card.findComponent(BaseGraphqlError).text()).toContain(
      'Something else failed',
    );
    expect(buttonLabels).toEqual(['Cancel']);
  });
});
