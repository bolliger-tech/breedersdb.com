import { afterEach, describe, expect, it } from 'vitest';
import UserPasswordChangeWarning from './UserPasswordChangeWarning.vue';
import { i18n } from 'src/boot/i18n';
import { addQuasarPlugins, mount } from 'src/utils/testHelpers';

addQuasarPlugins();

describe('UserPasswordChangeWarning', () => {
  const initialLocale = i18n.global.locale.value;

  afterEach(() => {
    i18n.global.locale.value = initialLocale;
  });

  it.each([
    ['en-US', true, 'Your personal access tokens stay valid.'],
    ['en-US', false, 'The personal access tokens of this user stay valid.'],
    ['de-CH', true, 'Deine persönlichen Zugangs-Token bleiben gültig.'],
    [
      'de-CH',
      false,
      'Die persönlichen Zugangs-Token dieses Users bleiben gültig.',
    ],
  ] as const)(
    'says in %s that the tokens stay valid (own password: %s)',
    (locale, isMe, message) => {
      i18n.global.locale.value = locale;
      const warning = mount(UserPasswordChangeWarning, { props: { isMe } });
      expect(warning.text()).toContain(message);
    },
  );
});
