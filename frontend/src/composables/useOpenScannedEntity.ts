import type { DocumentInput } from '@urql/vue';
import { useQuasar } from 'quasar';
import type { Ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'src/composables/useI18n';
import { useAcceptScannedCode } from 'src/composables/useAcceptScannedCode';
import { useOneShotQuery } from 'src/composables/useOneShotQuery';
import type { LabelledEntityType } from 'src/utils/labelIdUtils';
import { makeLabelIdWhere } from 'src/utils/scannedCodeUtils';

/**
 * Returns a scanned code handler that opens the target entity the code
 * belongs to, or searches for the code if there is none.
 */
export function useOpenScannedEntity<Data, Where>({
  target,
  query,
  getId,
  path,
  search,
}: {
  target: LabelledEntityType;
  query: DocumentInput<Data, { where: Where }>;
  getId: (data: Data) => number | undefined;
  path: string;
  search: Ref<string>;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const { notify } = useQuasar();
  const acceptScannedCode = useAcceptScannedCode(target);
  const { query: queryOnce } = useOneShotQuery();

  return async function openScannedEntity(code: string) {
    const scanned = acceptScannedCode(code);
    if (!scanned) {
      return;
    }

    // offline is a regular case in the field: tell the user and keep the
    // code in the search, which runs again once the list can load
    const result = await queryOnce(
      query,
      { where: makeLabelIdWhere(target, scanned, code) as Where },
      { requestPolicy: 'network-only' },
    ).catch(() => {
      notify({
        type: 'negative',
        message: t('entity.scannedLookupFailed'),
        timeout: 3000,
        position: 'top',
      });
      return null;
    });
    const id = result?.data && getId(result.data);

    if (id) {
      await router.push({ path: `${path}/${id}` });
    } else {
      search.value = code;
    }
  };
}
