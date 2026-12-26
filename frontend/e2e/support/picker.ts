import type { Page } from '@playwright/test';
import { getEntityPickerInputMethodStorageKey } from 'src/utils/entityPickerUtils';
import type { PickerEntityType } from 'src/utils/scannedCodeUtils';

// Preseed an entity picker's input method via localStorage: the default QR
// scanner needs a camera and floods the console with NotSupportedError in
// headless. Quasar LocalStorage prefixes string values with __q_strn|.
// addInitScript only runs on a fresh document, so call this before page.goto.
export async function preseedPickerInputMethod(
  page: Page,
  entityType: PickerEntityType,
  inputMethod: 'label-id' | 'name',
): Promise<void> {
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key!, value!),
    [
      getEntityPickerInputMethodStorageKey(entityType),
      `__q_strn|${inputMethod}`,
    ],
  );
}
