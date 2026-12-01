import { graphql } from 'src/graphql';
import { useOneShotQuery } from 'src/composables/useOneShotQuery';

export type NameHolder = 'crossing' | 'lot' | 'cultivar' | 'plantGroup';

// Mirrors the triggers prevent_name_override_conflicts() and
// prevent_name_conflicts(): a crossing name and the display name overrides of
// lots, cultivars and plant groups share one namespace.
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

export function useNameHolder({
  entity,
  existingId,
}: {
  entity: NameHolder;
  existingId?: number | undefined;
}) {
  const { query: queryOnce, fetching } = useOneShotQuery();

  // The entity being edited may keep its own name.
  const notSelf = (holder: NameHolder) =>
    holder === entity && existingId ? { id: { _neq: existingId } } : {};

  async function findNameHolder(name: string): Promise<NameHolder | null> {
    const result = await queryOnce(
      query,
      {
        crossings: { name: { _eq: name }, ...notSelf('crossing') },
        lots: { name_override: { _eq: name }, ...notSelf('lot') },
        cultivars: { name_override: { _eq: name }, ...notSelf('cultivar') },
        plant_groups: {
          name_override: { _eq: name },
          ...notSelf('plantGroup'),
        },
      },
      { requestPolicy: 'cache-and-network' },
    );

    // Torn down mid-check: there is no form left to keep from saving.
    if (!result) return null;

    const { data } = result;
    if (!data) {
      throw new Error(`No data in response: ${JSON.stringify(result)}`);
    }

    if (data.crossings.length) return 'crossing';
    if (data.lots.length) return 'lot';
    if (data.cultivars.length) return 'cultivar';
    if (data.plant_groups.length) return 'plantGroup';
    return null;
  }

  return { findNameHolder, fetching };
}
