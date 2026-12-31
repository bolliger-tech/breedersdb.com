import { describe, expect, it } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { CombinedError } from '@urql/vue';
import ForgotPasswordForm from './ForgotPasswordForm.vue';
import {
  addQuasarPlugins,
  makeRouter,
  mount,
  setLocale,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

describe('ForgotPasswordForm', () => {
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
      setLocale(locale);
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
