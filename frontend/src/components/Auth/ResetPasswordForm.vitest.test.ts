import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { CombinedError } from '@urql/vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import ResetPasswordForm from './ResetPasswordForm.vue';
import {
  addQuasarPlugins,
  getButton,
  getField,
  mount,
  urqlResp,
} from 'src/utils/testHelpers';

addQuasarPlugins();

async function mountForm(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)', component: ResetPasswordForm }],
  });
  await router.push(path);
  return mount(ResetPasswordForm, {
    plugins: [router],
    urqlMock: {
      executeMutation: urqlResp(
        new CombinedError({
          graphQLErrors: [
            {
              message: 'Unauthorized: Invalid token',
              extensions: { code: 401 },
            },
          ],
        }),
      ),
    },
  });
}

describe('ResetPasswordForm', () => {
  it('says that the token is missing', async () => {
    const form = await mountForm('/reset-password');
    expect(form.text()).toContain('The password reset token is missing');
    expect(form.find('form').exists()).toBe(false);
  });

  it('links to a new reset link if the token is rejected', async () => {
    const form = await mountForm('/reset-password?token=bogus');
    await getField(form, 'New password')
      .get('input')
      .setValue('Unit.test.password.1');
    await form.get('form').trigger('submit');
    await flushPromises();

    expect(form.text()).toContain('Invalid or expired password reset link');
    expect(
      getButton(form, 'Get new password reset link').attributes('href'),
    ).toBe('/forgot-password');
  });
});
