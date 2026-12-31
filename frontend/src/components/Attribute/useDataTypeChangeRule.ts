import { graphql, type AttributeDataTypes } from 'src/graphql';
import { useI18n } from 'src/composables/useI18n';
import { useOneShotQuery } from 'src/composables/useOneShotQuery';
import { useFailedCheckMessage } from 'src/composables/useFailedCheckMessage';

// The data type can't be changed once the attribute has values. Check it
// upfront, so that the user sees a clear message instead of a failed save.
export function useDataTypeChangeRule({
  attributeId,
  initialDataType,
}: {
  attributeId: number | undefined;
  initialDataType: AttributeDataTypes;
}) {
  const query = graphql(`
    query AttributeHasAttributions($attributeId: Int!) {
      attribution_values_aggregate(
        where: { attribute_id: { _eq: $attributeId } }
      ) {
        aggregate {
          count
        }
      }
    }
  `);

  const { query: queryOnce, fetching } = useOneShotQuery();
  const { withFailedCheckMessage } = useFailedCheckMessage();
  const { t } = useI18n();

  const dataTypeChangeRule = withFailedCheckMessage(
    async (dataType: AttributeDataTypes | undefined) => {
      if (!attributeId || dataType === initialDataType) {
        return true;
      }

      const result = await queryOnce(
        query,
        { attributeId },
        { requestPolicy: 'network-only' },
      );

      // torn down mid-check: there is no form left to keep from saving
      if (!result) return true;

      const count = result.data!.attribution_values_aggregate.aggregate!.count;
      return count === 0 || t('attributes.dataTypeChangeNotAllowed');
    },
  );

  return { dataTypeChangeRule, fetching };
}
