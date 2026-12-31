import { graphql, type AttributeDataTypes } from 'src/graphql';
import { useI18n } from 'src/composables/useI18n';
import { useOneShotQuery } from 'src/composables/useOneShotQuery';

// The data type can't be changed once the attribute has values. The database
// enforces this too, but its message doesn't reach the user in production, so
// check it upfront.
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
  const { t } = useI18n();

  async function dataTypeChangeRule(dataType: AttributeDataTypes | undefined) {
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
  }

  return { dataTypeChangeRule, fetching };
}
