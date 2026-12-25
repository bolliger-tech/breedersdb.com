import { useQuery } from '@urql/vue';
import { graphql, type VariablesOf } from 'src/graphql';

const query = graphql(`
  query MotherPlantsCount($where: mother_plants_bool_exp!) {
    mother_plants_aggregate(where: $where) {
      aggregate {
        count
      }
    }
  }
`);

// Without a condition, the entity is new and nothing is queried. The count is
// only current if the result is not stale: await the result, or check `stale`.
export function useMotherPlantsCount(
  where: VariablesOf<typeof query>['where'] | undefined,
) {
  return useQuery({
    query,
    variables: { where: where ?? {} },
    pause: !where,
    requestPolicy: 'cache-and-network',
    context: { additionalTypenames: ['mother_plants'] },
  });
}
