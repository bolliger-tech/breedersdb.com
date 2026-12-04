import { describe, expect, it } from 'vitest';
import {
  buildPlantGroupPropositions,
  type CultivarCandidate,
  type LotCandidate,
} from './plantGroupPropositions';

let nextId = 1;

function cultivar(
  lotDisplayName: string,
  nameSegment: string,
  groups: string[] = [],
  nameOverride: string | null = null,
): CultivarCandidate {
  return {
    id: nextId++,
    display_name: nameOverride ?? `${lotDisplayName}.${nameSegment}`,
    name_segment: nameSegment,
    name_override: nameOverride,
    plant_groups: groups.map((name_segment) => ({ name_segment })),
  };
}

// nextFreeCultivarNameSegment is computed by the server from all cultivars
// of the lot, cultivars holds only the ones the query returned
function lot(
  fullName: string,
  nextFreeCultivarNameSegment: string | null,
  cultivars: [string, string[]?, string?][],
  {
    nameOverride = null,
    isVariety = false,
  }: { nameOverride?: string | null; isVariety?: boolean } = {},
): LotCandidate {
  const displayName = nameOverride ?? fullName;
  return {
    id: nextId++,
    display_name: displayName,
    name_override: nameOverride,
    is_variety: isVariety,
    next_free_cultivar_name_segment: nextFreeCultivarNameSegment,
    cultivars: cultivars.map(([segment, groups, override]) =>
      cultivar(displayName, segment, groups, override ?? null),
    ),
  };
}

// fixture from issue #350
const lots = [
  lot('TopRes.21A', '003', [['001', ['A', 'OLD']], ['002'], ['005', ['NEU']]]),
  lot('TopRes.22A', '002', [['001', [], 'Rubinola']]),
  lot('TopRes.23A', '003', [['001', ['A']], ['002']]),
  lot('TopResX.21A', '002', [['001', ['A']]]),
  lot('TopResX.23A', '001', []),
  lot('Other.20A', '003', [['001'], ['002']], { nameOverride: 'MyLot' }),
  lot('VARIETY.000', '001', [['gala', ['A'], 'Gala']], { isVariety: true }),
];
const candidates = {
  lots,
  cultivarsWithNameOverride: lots
    .flatMap((l) => l.cultivars)
    .filter((c) => c.name_override !== null),
};

// same options as the app uses (see useAutocreatePropositions())
const { compare } = new Intl.Collator('en', {
  numeric: true,
  sensitivity: 'accent',
  ignorePunctuation: false,
});

function propose(term: string, candidatesOverride = candidates) {
  return buildPlantGroupPropositions(term, candidatesOverride, compare).map(
    (p) => `${p.nextFree ? '+C' : '+G'} ${p.label.existing}${p.label.new}`,
  );
}

describe('buildPlantGroupPropositions', () => {
  it('creates the group in an existing cultivar that matches exactly (case 1)', () => {
    expect(propose('TopRes.21A.001.NEU')).toEqual([
      '+G TopRes.21A.001.NEU',
      '+G TopResX.21A.001.NEU',
    ]);
  });

  it.each([
    // case 2: typed cultivar number is ignored for new cultivars, the first gap is used
    ['TopRes.21A.009.NEU', ['+C TopRes.21A.003.NEU', '+C TopResX.21A.002.NEU']],
    // case 3: group defaults to S
    ['TopRes.21A.003', ['+C TopRes.21A.003.S', '+C TopResX.21A.002.S']],
    // case 9: cultivars with a name override count for the next free number
    ['TopRes.22A.001.NEU', ['+C TopRes.22A.002.NEU']],
    // case 10: no cultivar typed, empty lot starts at 001
    ['TopRes.23A', ['+C TopRes.23A.003.S', '+C TopResX.23A.001.S']],
  ])(
    'proposes the next free cultivar if no cultivar matches: %s',
    (term, expected) => {
      expect(propose(term)).toEqual(expected);
    },
  );

  it.each([
    // case 4
    ['TopRes.21A.002', ['+G TopRes.21A.002.S', '+C TopResX.21A.002.S']],
    // case 5: partial match proposes the group in each match plus next free
    [
      'TopRes.21A.0.NEU',
      [
        '+G TopRes.21A.001.NEU',
        '+G TopRes.21A.002.NEU',
        '+C TopRes.21A.003.NEU',
        '+G TopResX.21A.001.NEU',
        '+C TopResX.21A.002.NEU',
      ],
    ],
    // case 6
    ['TopRes.21A.005.NE', ['+G TopRes.21A.005.NE', '+C TopResX.21A.002.NE']],
    // case 7: the group exists in every exactly matching cultivar
    ['TopRes.21A.001.A', []],
    // case 8: a disabled group exists too
    ['TopRes.21A.001.OLD', ['+G TopResX.21A.001.OLD']],
    // case 12: empty lot segment matches every lot of the crossing
    [
      'Top..001.NEU',
      [
        '+G TopRes.21A.001.NEU',
        '+G TopRes.23A.001.NEU',
        '+G TopResX.21A.001.NEU',
        '+C TopRes.22A.002.NEU',
        '+C TopResX.23A.001.NEU',
      ],
    ],
    // case 13: empty cultivar segment matches every cultivar
    [
      'TopRes.23A..NEU',
      [
        '+G TopRes.23A.001.NEU',
        '+G TopRes.23A.002.NEU',
        '+C TopRes.23A.003.NEU',
        '+C TopResX.23A.001.NEU',
      ],
    ],
    // case 13b
    [
      'TopRes.21A.',
      [
        '+G TopRes.21A.001.S',
        '+G TopRes.21A.002.S',
        '+G TopRes.21A.005.S',
        '+C TopRes.21A.003.S',
        '+G TopResX.21A.001.S',
        '+C TopResX.21A.002.S',
      ],
    ],
  ])('proposes groups in matching cultivars: %s', (term, expected) => {
    expect(propose(term)).toEqual(expected);
  });

  it.each([
    // case 14: lot matched by its name override
    ['MyLot.002.NEU', ['+G MyLot.002.NEU']],
    // case 15
    ['MyLot.003.NEU', ['+C MyLot.003.NEU']],
    // case 16: cultivar matched by its name override
    ['Gala.NEU', ['+G Gala.NEU']],
    // case 17
    ['Gal.NEU', ['+G Gala.NEU']],
    // case 18: never a new cultivar in a variety lot
    ['VARIETY.000.boskoop.S', []],
  ])('matches name overrides: %s', (term, expected) => {
    expect(propose(term)).toEqual(expected);
  });

  it('takes the next free cultivar from the lot, not from its cultivars', () => {
    // the query returns only the cultivars matching the typed segment
    const partial = lot('Part.25A', '004', [['002']]);
    const result = propose('Part.25A.002.NEU', {
      lots: [partial],
      cultivarsWithNameOverride: [],
    });

    expect(result).toEqual(['+G Part.25A.002.NEU']);
    expect(
      propose('Part.25A.009.NEU', {
        lots: [partial],
        cultivarsWithNameOverride: [],
      }),
    ).toEqual(['+C Part.25A.004.NEU']);
  });

  it('proposes no new cultivar if the lot is full', () => {
    expect(
      propose('Full.25A.009.NEU', {
        lots: [lot('Full.25A', null, [])],
        cultivarsWithNameOverride: [],
      }),
    ).toEqual([]);
  });

  it('proposes nothing if the group segment is invalid (case 19)', () => {
    expect(propose('TopRes.21A.001.NEU X')).toEqual([]);
  });

  it('proposes nothing for more than four segments (case 20)', () => {
    expect(propose('TopRes.21A.001.NEU.extra')).toEqual([]);
  });

  it('proposes at most 10, groups in existing cultivars first', () => {
    const big = lot(
      'Big.25A',
      '013',
      Array.from({ length: 12 }, (_, i): [string] => [
        String(i + 1).padStart(3, '0'),
      ]),
    );
    const result = propose('Big.25A.', {
      lots: [big],
      cultivarsWithNameOverride: [],
    });

    expect(result).toHaveLength(10);
    expect(result[0]).toBe('+G Big.25A.001.S');
    expect(result[9]).toBe('+G Big.25A.010.S');
  });

  it.each([
    ['AB.21A.001.NEU', '+G AB.21A.001.NEU'],
    ['AB.21A.009.NEU', '+C AB.21A.003.NEU'],
  ])(
    'ranks exactly typed segments first, even beyond the limit: %s',
    (term, expectedFirst) => {
      // all sort before AB.21A and fill the limit
      const similarLots = ['AAB', 'AABB', 'AABX'].flatMap((crossing) =>
        ['121A', '21A', '21AA', '21AB'].map((lotName) =>
          lot(`${crossing}.${lotName}`, '002', [['001'], ['009']]),
        ),
      );
      const result = propose(term, {
        lots: [...similarLots, lot('AB.21A', '003', [['001'], ['002']])],
        cultivarsWithNameOverride: [],
      });

      expect(result[0]).toBe(expectedFirst);
    },
  );

  it('proposes nothing if no lot matches (case 11)', () => {
    expect(propose('TopRes.24A')).toEqual([]);
  });
});
