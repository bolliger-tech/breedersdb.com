import { useI18n } from 'src/composables/useI18n';

export function useFailedCheckMessage() {
  const { t } = useI18n();

  // Quasar shows a rejected validation rule as an error without a message, so
  // the check must resolve to one.
  function withFailedCheckMessage<Args extends unknown[], Result>(
    check: (...args: Args) => Promise<Result>,
  ) {
    return async (...args: Args): Promise<Result | string> => {
      try {
        return await check(...args);
      } catch (error) {
        console.error(error);
        return t('base.validation.checkFailed');
      }
    };
  }

  return { withFailedCheckMessage };
}
