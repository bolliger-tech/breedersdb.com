import type { DocumentInput } from '@urql/vue';
import type { Ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAcceptScannedCode } from 'src/composables/useAcceptScannedCode';
import { useOneShotQuery } from 'src/composables/useOneShotQuery';
import type { LabelledEntityType } from 'src/utils/labelIdUtils';

type LabelIdFilter = { label_id: { _eq: string } };

/**
 * Returns a scanned code handler that opens the target entity the code
 * belongs to, or searches for the code if there is none.
 *
 * `where` turns the label ID filter of the scanned entity into a filter on
 * the target, e.g. `{ cultivars: filter }` for a cultivar code on lots.
 */
export function useOpenScannedEntity<Data, Where>({
  target,
  query,
  where,
  getId,
  path,
  search,
}: {
  target: LabelledEntityType;
  query: DocumentInput<Data, { where: Where }>;
  where: (filter: LabelIdFilter, scanned: LabelledEntityType) => Where;
  getId: (data: Data) => number | undefined;
  path: string;
  search: Ref<string>;
}) {
  const router = useRouter();
  const acceptScannedCode = useAcceptScannedCode(target);
  const { query: queryOnce } = useOneShotQuery();

  return async function openScannedEntity(code: string) {
    const scanned = acceptScannedCode(code);
    if (!scanned) {
      return;
    }

    const result = await queryOnce(
      query,
      { where: where({ label_id: { _eq: code } }, scanned) },
      { requestPolicy: 'network-only' },
    );
    const id = result?.data && getId(result.data);

    if (id) {
      await router.push({ path: `${path}/${id}` });
    } else {
      search.value = code;
    }
  };
}
