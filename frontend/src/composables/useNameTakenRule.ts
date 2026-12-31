import { graphql, type VariablesOf } from 'src/graphql';
import { useOneShotQuery } from 'src/composables/useOneShotQuery';
import { useFailedCheckMessage } from 'src/composables/useFailedCheckMessage';
import { useI18n } from 'src/composables/useI18n';

// Mirrors the triggers prevent_name_override_conflicts() and
// prevent_name_conflicts(): a crossing name and the display name overrides of
// lots, cultivars and plant groups share one namespace.
const nameColumns = {
  crossing: { table: 'crossings', column: 'name' },
  lot: { table: 'lots', column: 'name_override' },
  cultivar: { table: 'cultivars', column: 'name_override' },
  plantGroup: { table: 'plant_groups', column: 'name_override' },
} as const;

export type NamedEntityType = keyof typeof nameColumns;

const query = graphql(`
  query NameHolder(
    $crossings: crossings_bool_exp!
    $lots: lots_bool_exp!
    $cultivars: cultivars_bool_exp!
    $plant_groups: plant_groups_bool_exp!
  ) {
    crossings(where: $crossings, limit: 1) {
      id
    }
    lots(where: $lots, limit: 1) {
      id
    }
    cultivars(where: $cultivars, limit: 1) {
      id
    }
    plant_groups(where: $plant_groups, limit: 1) {
      id
    }
  }
`);

const entityTypes = Object.keys(nameColumns) as NamedEntityType[];

export function useNameTakenRule({
  entityType,
  existingId,
}: {
  entityType: NamedEntityType;
  existingId?: number | undefined;
}) {
  const { query: queryOnce, fetching } = useOneShotQuery();
  const { withFailedCheckMessage } = useFailedCheckMessage();
  const { t } = useI18n();

  function buildWhere(type: NamedEntityType, name: string) {
    const where: Record<string, unknown> = {
      [nameColumns[type].column]: { _eq: name },
    };
    // The entity being edited may keep its own name.
    if (type === entityType && existingId) where.id = { _neq: existingId };
    return where;
  }

  async function findNameHolder(name: string): Promise<NamedEntityType | null> {
    const variables = Object.fromEntries(
      entityTypes.map((type) => [
        nameColumns[type].table,
        buildWhere(type, name),
      ]),
    ) as VariablesOf<typeof query>;

    const result = await queryOnce(query, variables, {
      requestPolicy: 'cache-and-network',
    });

    // Torn down mid-check: there is no form left to keep from saving.
    if (!result) return null;

    const { data } = result;
    if (!data) {
      throw new Error(`No data in response: ${JSON.stringify(result)}`);
    }

    return (
      entityTypes.find((type) => data[nameColumns[type].table].length) ?? null
    );
  }

  const nameTakenRule = withFailedCheckMessage(
    async (name: string | null | undefined) => {
      if (!name) return true;
      const holder = await findNameHolder(name);
      return !holder || t(`base.validation.nameUsedBy.${holder}`);
    },
  );

  return { nameTakenRule, fetching };
}
