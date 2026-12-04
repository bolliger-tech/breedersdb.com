import { useQuery } from '@urql/vue';
import { graphql } from 'src/graphql';
import { watch, ref, type Ref, nextTick, computed } from 'vue';
import { useLocalizedSort } from 'src/composables/useLocalizedSort';
import {
  buildPlantGroupPropositions,
  findFittingNameStructures,
  toGroupSegment,
} from './plantGroupPropositions';

const autocreateCultivarFragment = graphql(`
  fragment autocreateCultivarFragment on cultivars @_unmask {
    id
    display_name
    name_segment
    name_override
  }
`);

const autocreateLotFragment = graphql(`
  fragment autocreateLotFragment on lots @_unmask {
    id
    display_name
    name_override
    is_variety
    next_free_cultivar_name_segment
  }
`);

// The typed segments sit at different positions per name structure, hence one
// fragment with its own variables per structure. Only the cultivars matching
// the typed cultivar segment and only the typed plant group are loaded: lots
// can hold hundreds of cultivars.
const autocreateCrossingLotFragment = graphql(
  `
    fragment autocreateCrossingLotFragment on lots @_unmask {
      ...autocreateLotFragment
      cultivars(
        where: {
          name_override: { _is_null: true }
          name_segment: { _ilike: $crossingLotCultivarSegment }
        }
      ) @include(if: $readCrossingLotCultivars) {
        ...autocreateCultivarFragment
        plant_groups(
          where: { name_segment: { _eq: $crossingLotGroupSegment } }
        ) {
          name_segment
        }
      }
    }
  `,
  [autocreateLotFragment, autocreateCultivarFragment],
);

const autocreateLotWithNameOverrideFragment = graphql(
  `
    fragment autocreateLotWithNameOverrideFragment on lots @_unmask {
      ...autocreateLotFragment
      cultivars(
        where: {
          name_override: { _is_null: true }
          name_segment: { _ilike: $lotNameOverrideCultivarSegment }
        }
      ) {
        ...autocreateCultivarFragment
        plant_groups(
          where: { name_segment: { _eq: $lotNameOverrideGroupSegment } }
        ) {
          name_segment
        }
      }
    }
  `,
  [autocreateLotFragment, autocreateCultivarFragment],
);

const autocreateCultivarWithNameOverrideFragment = graphql(
  `
    fragment autocreateCultivarWithNameOverrideFragment on cultivars @_unmask {
      ...autocreateCultivarFragment
      plant_groups(
        where: { name_segment: { _eq: $cultivarNameOverrideGroupSegment } }
      ) {
        name_segment
      }
    }
  `,
  [autocreateCultivarFragment],
);

// Pre-filters the candidates server side. buildPlantGroupPropositions() then
// applies the exact rules, so this query may return more than needed.
const query = graphql(
  `
    query PlantGroupAutocreateCandidates(
      $crossing: citext!
      $exactCrossing: citext!
      $exactNameOverride: citext!
      $lotSegment: citext!
      $lotNameOverride: citext!
      $cultivarNameOverride: citext!
      $readLotNameOverride: Boolean!
      $readCultivarNameOverride: Boolean!
      $crossingLotCultivarSegment: citext!
      $crossingLotGroupSegment: citext!
      $readCrossingLotCultivars: Boolean!
      $lotNameOverrideCultivarSegment: citext!
      $lotNameOverrideGroupSegment: citext!
      $cultivarNameOverrideGroupSegment: citext!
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
        ...autocreateCrossingLotFragment
      }
      # many similar crossings could push the exactly typed one beyond the
      # limit of lots_by_crossing
      lots_by_exact_crossing: lots(
        where: {
          name_override: { _is_null: true }
          crossing: { name: { _eq: $exactCrossing } }
          name_segment: { _ilike: $lotSegment }
        }
        order_by: { display_name: asc }
        limit: 100
      ) {
        ...autocreateCrossingLotFragment
      }
      lots_by_name_override: lots(
        where: { name_override: { _ilike: $lotNameOverride } }
        order_by: { display_name: asc }
        limit: 100
      ) @include(if: $readLotNameOverride) {
        ...autocreateLotWithNameOverrideFragment
      }
      # many similar name overrides could push the exactly typed one beyond
      # the limit of the queries above and below
      lots_by_exact_name_override: lots(
        where: { name_override: { _eq: $exactNameOverride } }
      ) @include(if: $readLotNameOverride) {
        ...autocreateLotWithNameOverrideFragment
      }
      cultivars_by_name_override: cultivars(
        where: { name_override: { _ilike: $cultivarNameOverride } }
        order_by: { display_name: asc }
        limit: 100
      ) @include(if: $readCultivarNameOverride) {
        ...autocreateCultivarWithNameOverrideFragment
      }
      cultivars_by_exact_name_override: cultivars(
        where: { name_override: { _eq: $exactNameOverride } }
      ) @include(if: $readCultivarNameOverride) {
        ...autocreateCultivarWithNameOverrideFragment
      }
    }
  `,
  [
    autocreateCrossingLotFragment,
    autocreateLotWithNameOverrideFragment,
    autocreateCultivarWithNameOverrideFragment,
  ],
);

function buildContainsPattern(segment: string) {
  return `%${segment.replace(/[\\%_]/g, '\\$&')}%`;
}

export function useAutocreatePropositions({
  searchValue,
}: {
  searchValue: Ref<string>;
}) {
  const queryVars = ref({
    crossing: '',
    exactCrossing: '',
    exactNameOverride: '',
    lotSegment: '',
    lotNameOverride: '',
    cultivarNameOverride: '',
    readLotNameOverride: false,
    readCultivarNameOverride: false,
    crossingLotCultivarSegment: '',
    crossingLotGroupSegment: '',
    readCrossingLotCultivars: false,
    lotNameOverrideCultivarSegment: '',
    lotNameOverrideGroupSegment: '',
    cultivarNameOverrideGroupSegment: '',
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

    const [first = '', second = '', third, fourth] = term.value.split('.');

    queryVars.value = {
      crossing: buildContainsPattern(first),
      exactCrossing: first,
      exactNameOverride: first,
      lotSegment: buildContainsPattern(second),
      lotNameOverride: buildContainsPattern(first),
      cultivarNameOverride: buildContainsPattern(first),
      readLotNameOverride: structures.value.lotNameOverride,
      readCultivarNameOverride: structures.value.cultivarNameOverride,
      // crossing.lot.cultivar.group
      crossingLotCultivarSegment: buildContainsPattern(third ?? ''),
      crossingLotGroupSegment: toGroupSegment(fourth),
      // without a typed cultivar, only the next free cultivar is proposed
      readCrossingLotCultivars: third !== undefined,
      // lotNameOverride.cultivar.group
      lotNameOverrideCultivarSegment: buildContainsPattern(second),
      lotNameOverrideGroupSegment: toGroupSegment(third),
      // cultivarNameOverride.group
      cultivarNameOverrideGroupSegment: toGroupSegment(second),
    };

    await nextTick();
    urqlQuery.executeQuery();
  }

  // the dots separate the name segments, so they must count when sorting
  const { localizedSortPredicate } = useLocalizedSort({
    options: { ignorePunctuation: false },
  });

  const propositions = computed(() => {
    if (!anyStructureFits.value) return null;
    if (fetching.value) return null;
    if (error.value) return null;
    if (!data.value) return null;

    const lotsById = new Map(
      [
        ...data.value.lots_by_exact_crossing,
        ...data.value.lots_by_crossing,
        ...(data.value.lots_by_name_override ?? []),
        ...(data.value.lots_by_exact_name_override ?? []),
      ].map((lot) => [lot.id, { ...lot, cultivars: lot.cultivars ?? [] }]),
    );

    const cultivarsWithNameOverrideById = new Map(
      [
        ...(data.value.cultivars_by_name_override ?? []),
        ...(data.value.cultivars_by_exact_name_override ?? []),
      ].map((cultivar) => [cultivar.id, cultivar]),
    );

    return buildPlantGroupPropositions(
      term.value,
      {
        lots: [...lotsById.values()],
        cultivarsWithNameOverride: [...cultivarsWithNameOverrideById.values()],
      },
      localizedSortPredicate,
    );
  });

  return { propositions, fetchError: error, fetching };
}
