import { graphql } from 'src/graphql';
import { useI18n } from 'src/composables/useI18n';
import { useOneShotQuery } from 'src/composables/useOneShotQuery';
import { useFailedCheckMessage } from 'src/composables/useFailedCheckMessage';

export type ValidationRuleInput = {
  min: number | undefined;
  max: number | undefined;
  step: number | undefined;
};

// The validation rule must hold for all existing values of the attribute. The
// database enforces this too, but its message doesn't reach the user in
// production, so check it upfront.
export function useValidationRuleChangeRule({
  attributeId,
  initialValidationRule,
}: {
  attributeId: number | undefined;
  initialValidationRule: ValidationRuleInput | null;
}) {
  const query = graphql(`
    query AttributeValuesNotMatchingValidationRuleCount(
      $id: Int!
      $validationRule: jsonb!
    ) {
      attributes_by_pk(id: $id) {
        values_not_matching_validation_rule_count(
          args: { validation_rule: $validationRule }
        )
      }
    }
  `);

  const { query: queryOnce, fetching } = useOneShotQuery();
  const { withFailedCheckMessage } = useFailedCheckMessage();
  const { t } = useI18n();

  // Only the changed fields show the message, so it points at what the user
  // entered.
  const validationRuleChangeRule = withFailedCheckMessage(
    async (
      field: keyof ValidationRuleInput,
      validationRule: ValidationRuleInput,
    ) => {
      if (
        !attributeId ||
        !initialValidationRule ||
        validationRule[field] === initialValidationRule[field]
      ) {
        return true;
      }

      const { min, max, step } = validationRule;
      // the other rules of the fields report an incomplete rule or a step of 0
      // or less, for which the database can't count the values
      if (
        min === undefined ||
        max === undefined ||
        step === undefined ||
        step <= 0
      ) {
        return true;
      }

      const result = await queryOnce(
        query,
        { id: attributeId, validationRule: { min, max, step } },
        { requestPolicy: 'network-only' },
      );

      // torn down mid-check: there is no form left to keep from saving
      if (!result) return true;

      const count =
        result.data!.attributes_by_pk!
          .values_not_matching_validation_rule_count!;
      return (
        count === 0 || t('attributes.validationRuleChangeNotAllowed', count)
      );
    },
  );

  return { validationRuleChangeRule, fetching };
}
