import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalStorage } from 'quasar';
import { addQuasarPlugins } from 'src/utils/testHelpers';

addQuasarPlugins();

async function startApp() {
  vi.resetModules();
  const { i18n } = await import('./i18n');
  return i18n.global.locale.value;
}

describe('locale at the start of the app', () => {
  beforeEach(() => {
    LocalStorage.clear();
  });

  it.each([
    ['de-CH', 'de-CH'],
    ['en-US', 'en-US'],
    ['en_US', 'en-US'],
    ['xx', 'en-US'],
  ])('for the stored locale %s is %s', async (stored, expected) => {
    LocalStorage.set('breedersdb-locale', stored);
    expect(await startApp()).toBe(expected);
  });

  it('is en-US if no locale is stored', async () => {
    expect(await startApp()).toBe('en-US');
  });
});
