import { findNextFreeCultivarNameSegment } from '../Cultivar/nextFreeCultivarNameSegment';
import { PLANT_GROUP_NAME_SEGMENT_PATTERN } from './plantGroupNameSegment';

export const DEFAULT_GROUP_SEGMENT = 'S';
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
  const nextFree = proposeNextFreeCultivar(lot, groupSegment);

  if (cultivarSegment === undefined) {
    return nextFree;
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

  return [...proposeGroups(matches), ...nextFree];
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
    const [crossing = '', lotSegment = '', cultivarSegment, group] = segments;
    candidates.lots
      .filter((lot) => {
        const [lotCrossing = '', lotName = ''] = lot.display_name.split('.');
        return (
          lot.name_override === null &&
          includesIgnoringCase(lotCrossing, crossing) &&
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
    const [lotName = '', cultivarSegment, group] = segments;
    candidates.lots
      .filter(
        (lot) =>
          lot.name_override !== null &&
          includesIgnoringCase(lot.name_override, lotName),
      )
      .forEach((lot) =>
        propositions.push(
          ...proposeInLot(lot, cultivarSegment, toGroupSegment(group)),
        ),
      );
  }

  if (structures.cultivarNameOverride) {
    const [cultivarName = '', group] = segments;
    const groupSegment = toGroupSegment(group);
    candidates.cultivarsWithNameOverride
      .filter(
        (c) =>
          c.name_override !== null &&
          includesIgnoringCase(c.name_override, cultivarName) &&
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

  const label = (p: PlantGroupProposition) =>
    `${p.label.existing}${p.label.new}`;
  const sortByLabel = (list: PlantGroupProposition[]) =>
    list.sort((a, b) => compare(label(a), label(b)));

  return [
    ...sortByLabel(valid.filter((p) => !p.nextFree)),
    ...sortByLabel(valid.filter((p) => p.nextFree)),
  ].slice(0, MAX_PROPOSITIONS);
}
