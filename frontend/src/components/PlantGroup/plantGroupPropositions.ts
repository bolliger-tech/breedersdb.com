import { findNextFreeCultivarNameSegment } from '../Cultivar/nextFreeCultivarNameSegment';
import { PLANT_GROUP_NAME_SEGMENT_PATTERN } from './plantGroupNameSegment';

const DEFAULT_GROUP_SEGMENT = 'S';
const MAX_PROPOSITIONS = 10;

export interface CultivarCandidate {
  id: number;
  display_name: string;
  name_segment: string;
  name_override: string | null;
  plant_groups: { name_segment: string }[];
}

export interface LotCandidate {
  id: number;
  display_name: string;
  name_override: string | null;
  is_variety: boolean;
  cultivars: CultivarCandidate[];
}

export interface PlantGroupCandidates {
  lots: LotCandidate[];
  cultivarsWithNameOverride: CultivarCandidate[];
}

export interface PlantGroupProposition {
  display_name: string;
  label: { existing: string; new: string };
  nextFree: boolean;
  entity:
    | { group: { cultivar_id: number; name_segment: string } }
    | {
        cultivar: {
          lot_id: number;
          name_segment: string;
          group: { name_segment: string };
        };
      };
}

function equalsIgnoringCase(a: string, b: string) {
  return a.toLowerCase() === b.toLowerCase();
}

function proposeGroup(
  cultivar: CultivarCandidate,
  groupSegment: string,
): PlantGroupProposition {
  return {
    display_name: `${cultivar.display_name}.${groupSegment}`,
    label: { existing: cultivar.display_name, new: `.${groupSegment}` },
    nextFree: false,
    entity: {
      group: { cultivar_id: cultivar.id, name_segment: groupSegment },
    },
  };
}

function proposeNextFreeCultivar(
  lot: LotCandidate,
  groupSegment: string,
): PlantGroupProposition[] {
  if (lot.is_variety) {
    return [];
  }

  const cultivarSegment = findNextFreeCultivarNameSegment(
    lot.cultivars.map((c) => c.name_segment),
  );
  if (cultivarSegment === null) {
    return [];
  }

  return [
    {
      display_name: `${lot.display_name}.${cultivarSegment}.${groupSegment}`,
      label: {
        existing: lot.display_name,
        new: `.${cultivarSegment}.${groupSegment}`,
      },
      nextFree: true,
      entity: {
        cultivar: {
          lot_id: lot.id,
          name_segment: cultivarSegment,
          group: { name_segment: groupSegment },
        },
      },
    },
  ];
}

function includesIgnoringCase(haystack: string, needle: string) {
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

function hasGroup(cultivar: CultivarCandidate, groupSegment: string) {
  return cultivar.plant_groups.some((g) =>
    equalsIgnoringCase(g.name_segment, groupSegment),
  );
}

function proposeInLot(
  lot: LotCandidate,
  cultivarSegment: string | undefined,
  groupSegment: string,
) {
  const nextFreeCultivar = proposeNextFreeCultivar(lot, groupSegment);

  if (cultivarSegment === undefined) {
    return nextFreeCultivar;
  }

  // cultivars with a name override are only matched by their name override
  const matches = lot.cultivars.filter(
    (c) =>
      c.name_override === null &&
      includesIgnoringCase(c.name_segment, cultivarSegment),
  );
  const exactMatches = matches.filter((c) =>
    equalsIgnoringCase(c.name_segment, cultivarSegment),
  );
  const proposeGroups = (cultivars: CultivarCandidate[]) =>
    cultivars
      .filter((c) => !hasGroup(c, groupSegment))
      .map((c) => proposeGroup(c, groupSegment));

  if (exactMatches.length) {
    return proposeGroups(exactMatches);
  }

  return [...proposeGroups(matches), ...nextFreeCultivar];
}

function toGroupSegment(typed: string | undefined) {
  return typed || DEFAULT_GROUP_SEGMENT;
}

/**
 * Finds the name structures the typed term can be read in, by its segment
 * count:
 * - crossing.lot[.cultivar[.group]]
 * - lotNameOverride.cultivar[.group]
 * - cultivarNameOverride.group
 */
export function findFittingNameStructures(term: string) {
  const segmentCount = term.split('.').length;
  return {
    crossingLot: segmentCount >= 2 && segmentCount <= 4,
    lotNameOverride: segmentCount === 2 || segmentCount === 3,
    cultivarNameOverride: segmentCount === 2,
  };
}

/**
 * Proposes plant groups to create for the typed term. The term is read in
 * each name structure that fits (see findFittingNameStructures()).
 *
 * The candidates may be a superset of the matching entities.
 */
export function buildPlantGroupPropositions(
  term: string,
  candidates: PlantGroupCandidates,
  compare: (a: string, b: string) => number,
): PlantGroupProposition[] {
  const segments = term.split('.');
  const structures = findFittingNameStructures(term);
  const propositions: PlantGroupProposition[] = [];

  if (structures.crossingLot) {
    const [crossingSegment = '', lotSegment = '', cultivarSegment, group] =
      segments;
    candidates.lots
      .filter((lot) => {
        const [lotCrossing = '', lotName = ''] = lot.display_name.split('.');
        return (
          lot.name_override === null &&
          includesIgnoringCase(lotCrossing, crossingSegment) &&
          includesIgnoringCase(lotName, lotSegment)
        );
      })
      .forEach((lot) =>
        propositions.push(
          ...proposeInLot(lot, cultivarSegment, toGroupSegment(group)),
        ),
      );
  }

  if (structures.lotNameOverride) {
    const [lotNameOverride = '', cultivarSegment, group] = segments;
    candidates.lots
      .filter(
        (lot) =>
          lot.name_override !== null &&
          includesIgnoringCase(lot.name_override, lotNameOverride),
      )
      .forEach((lot) =>
        propositions.push(
          ...proposeInLot(lot, cultivarSegment, toGroupSegment(group)),
        ),
      );
  }

  if (structures.cultivarNameOverride) {
    const [cultivarNameOverride = '', group] = segments;
    const groupSegment = toGroupSegment(group);
    candidates.cultivarsWithNameOverride
      .filter(
        (c) =>
          // the display name of these cultivars is their name override
          includesIgnoringCase(c.display_name, cultivarNameOverride) &&
          !hasGroup(c, groupSegment),
      )
      .forEach((c) => propositions.push(proposeGroup(c, groupSegment)));
  }

  const valid = propositions.filter((p) =>
    PLANT_GROUP_NAME_SEGMENT_PATTERN.test(
      'group' in p.entity
        ? p.entity.group.name_segment
        : p.entity.cultivar.group.name_segment,
    ),
  );

  // segments are matched as substrings, so without this, many similar names
  // could push the exactly typed one beyond the limit
  const countExactLeadingSegments = (p: PlantGroupProposition) => {
    const nameSegments = p.display_name.split('.');
    const count = segments.findIndex(
      (s, i) => !equalsIgnoringCase(s, nameSegments[i] ?? ''),
    );
    return count === -1 ? segments.length : count;
  };

  return valid
    .map((p) => ({ p, exactSegments: countExactLeadingSegments(p) }))
    .sort(
      (a, b) =>
        b.exactSegments - a.exactSegments ||
        Number(a.p.nextFree) - Number(b.p.nextFree) ||
        compare(a.p.display_name, b.p.display_name),
    )
    .map(({ p }) => p)
    .slice(0, MAX_PROPOSITIONS);
}
