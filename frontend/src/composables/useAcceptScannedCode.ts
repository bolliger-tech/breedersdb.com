import { useQuasar } from 'quasar';
import { useI18n } from 'src/composables/useI18n';
import type { ScannedEntityType } from 'src/utils/scannedCodeUtils';
import {
  parseScannedCode,
  formatWrongLabelMessage,
} from 'src/utils/scannedCodeUtils';

/**
 * Returns a function that gives the entity type of a scanned code, or
 * notifies the user about a wrong label and returns null if the target
 * doesn't accept it.
 */
export function useAcceptScannedCode(target: ScannedEntityType) {
  const { t } = useI18n();
  const { notify } = useQuasar();

  return function acceptScannedCode(code: string) {
    const { entityType, accepted } = parseScannedCode(code, target);

    if (!accepted) {
      notify({
        type: 'negative',
        message: formatWrongLabelMessage(entityType, target, t),
        timeout: 3000,
        position: 'top',
      });
      return null;
    }

    return entityType;
  };
}
