import { beforeEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { LocalStorage } from 'quasar';
import { i18n } from 'src/boot/i18n';
import EntitySelect from 'src/components/Entity/Edit/EntitySelect.vue';
import SignInForm from './SignInForm.vue';
import {
  addQuasarPlugins,
  getField,
  makeRouter,
  mount,
  setLocale,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

async function signIn(userLocale: string) {
  const form = mount(SignInForm, {
    plugins: [makeRouter()],
    urqlMock: {
      executeMutation: urqlResp({ SignIn: { id: 1, locale: userLocale } }),
    },
  });
  await form.get('form').trigger('submit');
  await flushPromises();
}

describe('SignInForm', () => {
  beforeEach(() => {
    LocalStorage.clear();
  });

  it.each([
    { userLocale: 'de-CH', before: 'en-US', after: 'de-CH' },
    { userLocale: 'en-US', before: 'de-CH', after: 'en-US' },
    { userLocale: 'en_US', before: 'de-CH', after: 'en-US' },
    { userLocale: 'xx', before: 'de-CH', after: 'en-US' },
    { userLocale: '', before: 'de-CH', after: 'en-US' },
  ] as const)(
    'activates and stores $after for a user with the locale "$userLocale"',
    async ({ userLocale, before, after }) => {
      setLocale(before);
      await signIn(userLocale);

      expect(i18n.global.locale.value).toBe(after);
      expect(LocalStorage.getItem('breedersdb-locale')).toBe(after);
    },
  );

  it('lets selects render after a sign-in with an invalid locale', async () => {
    setLocale('de-CH');
    await signIn('en_US');

    const select = mount(EntitySelect as Component, {
      props: {
        label: 'Orchard',
        modelValue: null,
        options: [{ id: 1, name: 'North' }],
        optionValue: 'id',
        optionLabel: 'name',
      },
    });
    expect(getField(select, 'Orchard').find('input').exists()).toBe(true);
  });
});
