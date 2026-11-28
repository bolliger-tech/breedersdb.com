import { useQuasar } from 'quasar';
import { useI18n } from 'src/composables/useI18n';
import type { LabelledEntityType } from 'src/utils/labelIdUtils';
import {
  isScannedLabelId,
  parseScannedCode,
  formatWrongLabelMessage,
} from 'src/utils/scannedCodeUtils';

/**
 * Returns a function that gives the entity type of a scanned code, or
 * notifies the user and returns null if the code is no label or the target
 * doesn't accept it.
 */
export function useAcceptScannedCode(target: LabelledEntityType) {
  const { t } = useI18n();
  const { notify } = useQuasar();

  function notifyError(message: string) {
    notify({ type: 'negative', message, timeout: 3000, position: 'top' });
  }

  return function acceptScannedCode(code: string) {
    if (!isScannedLabelId(code)) {
      notifyError(t('entity.notALabel'));
      return null;
    }

    const { entityType, accepted } = parseScannedCode(code, target);

    if (!accepted) {
      notifyError(formatWrongLabelMessage(entityType, target, t));
      return null;
    }

    return entityType;
  };
}
