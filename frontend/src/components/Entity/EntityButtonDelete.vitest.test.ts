import { afterEach, describe, it, expect } from 'vitest';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { QBtn, QCard } from 'quasar';
import { CombinedError } from '@urql/core';
import EntityButtonDelete from './EntityButtonDelete.vue';
import BaseGraphqlError from 'src/components/Base/BaseGraphqlError.vue';
import { addQuasarPlugins } from 'src/utils/testHelpers';
import { i18n } from 'src/boot/i18n';

addQuasarPlugins();

// an open dialog has a timer that fails if it fires after the test file is done
enableAutoUnmount(afterEach);

const foreignKeyError = new CombinedError({
  graphQLErrors: [
    'Foreign key violation. update or delete on table "orchards" violates foreign key constraint "plant_rows_orchard_id_fkey" on table "plant_rows"',
  ],
});

const blockedMessage =
  'This orchard cannot be deleted because some rows depend on it. Delete the rows first.';

function plantsForeignKeyError(table: string, constraint: string) {
  return new CombinedError({
    graphQLErrors: [
      `Foreign key violation. update or delete on table "${table}" violates foreign key constraint "${constraint}" on table "plants"`,
    ],
  });
}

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
  afterEach(() => {
    i18n.global.locale.value = 'en-US';
  });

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

  it.each([
    {
      locale: 'en-US',
      table: 'rootstocks',
      constraint: 'plants_rootstock_id_fkey',
      message:
        'This rootstock cannot be deleted because some plants still use it. Change the rootstock of these plants first.',
    },
    {
      locale: 'en-US',
      table: 'graftings',
      constraint: 'plants_grafting_id_fkey',
      message:
        'This grafting cannot be deleted because some plants still use it. Change the grafting of these plants first.',
    },
    {
      locale: 'de-CH',
      table: 'rootstocks',
      constraint: 'plants_rootstock_id_fkey',
      message:
        'Du kannst diese/n Unterlage nicht löschen, weil noch Pflanzen davon abhängen. Ändere zuerst die Unterlage dieser Pflanzen.',
    },
    {
      locale: 'de-CH',
      table: 'graftings',
      constraint: 'plants_grafting_id_fkey',
      message:
        'Du kannst diese/n Veredelung nicht löschen, weil noch Pflanzen davon abhängen. Ändere zuerst die Veredelung dieser Pflanzen.',
    },
  ] as const)(
    'asks to change the plants if they block deleting $table ($locale)',
    async ({ locale, table, constraint, message }) => {
      i18n.global.locale.value = locale;

      const { card, buttonLabels } = await openDialog({
        error: plantsForeignKeyError(table, constraint),
      });

      expect(card.text()).toContain(message);
      expect(buttonLabels).toEqual(['OK']);
    },
  );
});
