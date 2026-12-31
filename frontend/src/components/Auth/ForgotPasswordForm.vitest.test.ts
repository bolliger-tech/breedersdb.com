import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { CombinedError } from '@urql/vue';
import ForgotPasswordForm from './ForgotPasswordForm.vue';
import { i18n } from 'src/boot/i18n';
import {
  addQuasarPlugins,
  makeRouter,
  mount,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

describe('ForgotPasswordForm', () => {
  const initialLocale = i18n.global.locale.value;

  beforeEach(() => {
    // the router of the app sets the state, the memory history does not
    history.replaceState({}, '');
  });

  afterEach(() => {
    i18n.global.locale.value = initialLocale;
  });

  it.each([
    [
      'en-US',
      'Too many password reset requests. Please try again later.',
    ] as const,
    [
      'de-CH',
      'Zu viele Anfragen zum Zurücksetzen des Passworts. Bitte versuche es später erneut.',
    ] as const,
  ])(
    'says in %s that there were too many requests',
    async (locale, message) => {
      i18n.global.locale.value = locale;
      const form = mount(ForgotPasswordForm, {
        plugins: [makeRouter()],
        urqlMock: {
          executeMutation: urqlResp(
            new CombinedError({
              graphQLErrors: [
                { message: 'Too Many Requests', extensions: { code: 429 } },
              ],
            }),
          ),
        },
      });
      await form.get('input').setValue('user@example.com');
      await form.get('form').trigger('submit');
      await flushPromises();

      expect(form.text()).toContain(message);
    },
  );
});
