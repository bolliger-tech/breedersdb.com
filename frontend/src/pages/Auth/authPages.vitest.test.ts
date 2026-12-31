import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';
import ForgotPasswordPage from './ForgotPasswordPage.vue';
import ResetPasswordPage from './ResetPasswordPage.vue';
import SignInPage from './SignInPage.vue';
import {
  addQuasarPlugins,
  getField,
  makeRouter,
  mountAsync,
} from 'src/utils/testHelpers';

addQuasarPlugins();

async function openPage(Page: Component, path: string) {
  const router = makeRouter();
  await router.push(path);
  const page = await mountAsync(Page, { plugins: [router] });
  return { page, router };
}

describe('auth pages for a signed-in user', () => {
  beforeEach(() => {
    // the router of the app sets the state, the memory history does not
    history.replaceState({}, '');
    document.cookie = 'breedersdb.user={"id":1,"email":"me@example.com"}';
  });

  afterEach(() => {
    document.cookie = 'breedersdb.user=; Max-Age=0';
  });

  it('opens the form for the new password', async () => {
    const { page, router } = await openPage(
      ResetPasswordPage,
      '/reset-password?token=abc',
    );
    expect(router.currentRoute.value.path).toBe('/reset-password');
    expect(getField(page, 'New password').exists()).toBe(true);
  });

  it('opens the form to request a reset link', async () => {
    const { page, router } = await openPage(
      ForgotPasswordPage,
      '/forgot-password',
    );
    expect(router.currentRoute.value.path).toBe('/forgot-password');
    expect(getField(page, 'Email').exists()).toBe(true);
  });

  it('redirects from the sign-in to the start page', async () => {
    const { router } = await openPage(SignInPage, '/sign-in');
    expect(router.currentRoute.value.path).toBe('/');
  });
});
