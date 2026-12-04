import { useQuery } from '@urql/vue';
import { graphql } from 'src/graphql';
import { watch, ref, type Ref, nextTick, computed } from 'vue';
import { useLocalizedSort } from 'src/composables/useLocalizedSort';
import {
  buildPlantGroupPropositions,
  findFittingNameStructures,
} from './plantGroupPropositions';

// Pre-filters the candidates server side. buildPlantGroupPropositions() then
// applies the exact rules, so this query may return more than needed.
const query = graphql(`
  query PlantGroupAutocreateCandidates(
    $crossing: citext!
    $lotSegment: citext!
    $lotNameOverride: citext!
    $cultivarNameOverride: citext!
    $readLotNameOverride: Boolean!
    $readCultivarNameOverride: Boolean!
  ) {
    lots_by_crossing: lots(
      where: {
        name_override: { _is_null: true }
        crossing: { name: { _ilike: $crossing } }
        name_segment: { _ilike: $lotSegment }
      }
      order_by: { display_name: asc }
      limit: 100
    ) {
      id
      display_name
      name_override
      is_variety
      cultivars {
        id
        display_name
        name_segment
        name_override
        plant_groups {
          name_segment
        }
      }
    }
    lots_by_name_override: lots(
      where: { name_override: { _ilike: $lotNameOverride } }
      order_by: { display_name: asc }
      limit: 100
    ) @include(if: $readLotNameOverride) {
      id
      display_name
      name_override
      is_variety
      cultivars {
        id
        display_name
        name_segment
        name_override
        plant_groups {
          name_segment
        }
      }
    }
    cultivars_by_name_override: cultivars(
      where: { name_override: { _ilike: $cultivarNameOverride } }
      order_by: { display_name: asc }
      limit: 100
    ) @include(if: $readCultivarNameOverride) {
      id
      display_name
      name_segment
      name_override
      plant_groups {
        name_segment
      }
    }
  }
`);

function containsPattern(segment: string) {
  return `%${segment.replace(/[\\%_]/g, '\\$&')}%`;
}

export function useAutocreatePropositions({
  searchValue,
}: {
  searchValue: Ref<string>;
}) {
  const queryVars = ref({
    crossing: '',
    lotSegment: '',
    lotNameOverride: '',
    cultivarNameOverride: '',
    readLotNameOverride: false,
    readCultivarNameOverride: false,
  });

  const { data, error, fetching, ...urqlQuery } = useQuery({
    query: query,
    variables: queryVars,
    requestPolicy: 'cache-and-network',
    pause: true,
    context: { additionalTypenames: ['cultivars', 'lots', 'plant_groups'] },
  });

  const term = computed(() => searchValue.value.trim());
  const structures = computed(() => findFittingNameStructures(term.value));
  const anyStructureFits = computed(() =>
    Object.values(structures.value).some(Boolean),
  );

  watch(term, () => fetchPropositions(), {
    immediate: true,
  });

  async function fetchPropositions() {
    if (!anyStructureFits.value) return;

    const [first = '', second = ''] = term.value.split('.');

    queryVars.value = {
      crossing: containsPattern(first),
      lotSegment: containsPattern(second),
      lotNameOverride: containsPattern(first),
      cultivarNameOverride: containsPattern(first),
      readLotNameOverride: structures.value.lotNameOverride,
      readCultivarNameOverride: structures.value.cultivarNameOverride,
    };

    await nextTick();
    urqlQuery.executeQuery();
  }

  const { localizedSortPredicate } = useLocalizedSort();

  const propositions = computed(() => {
    if (!anyStructureFits.value) return null;
    if (fetching.value) return null;
    if (error.value) return null;
    if (!data.value) return null;

    return buildPlantGroupPropositions(
      term.value,
      {
        lots: [
          ...data.value.lots_by_crossing,
          ...(data.value.lots_by_name_override ?? []),
        ],
        cultivarsWithNameOverride: data.value.cultivars_by_name_override ?? [],
      },
      localizedSortPredicate,
    );
  });

  return { propositions, fetchError: error, fetching };
}
