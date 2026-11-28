export const cultivars = {
  title: 'Cultivar | Cultivare',
  searchPlaceholder: {
    subset: 'Suche {subset} nach Name, Kürzel oder ID',
    all: 'Suche nach Name, Kürzel oder ID',
  },
  fields: {
    labelId: 'Etiketten-ID',
    acronym: 'Kürzel',
    breeder: 'Züchter/in',
    lot: 'Los',
    isVariety: 'ist Sorte',
    cultivarId: 'Cultivar-ID',
  },
  acronymExplainer:
    'Beim Erfassen einer neuen Kreuzung, dient das Kürzel als Teil des Kreuzungsnamens. Kürzel müssen einmalig sein.',
  validation: {
    nameNotUniqueWithLot:
      'Dieser Name wird bereits verwendet (in Kombination mit dem ausgewählten Los)',
    nameSegmentFormat:
      'Ungültiges Format. Muss eine dreistellige Zahl sein. Beispiel: 012',
    lotDescendsFromCultivar:
      'Das gewählte Los stammt von diesem Cultivar ab. Das Cultivar kann darum nicht dazu gehören.',
  },
  errors: {
    labelIdinvalid: 'Ungültige Etiketten-ID',
    labelIdNotFound: 'Das Cultivar {labelId} wurde nicht gefunden',
  },
  breedersCultivar: 'Zuchtnummer | Zuchtnummern',
  variety: 'Sorte | Sorten',
  type: 'Typ',
  pedigree: {
    title: 'Abstammung',
    unknown: 'unbekannt',
    parentsUnknown: 'Eltern unbekannt',
    parents: 'Eltern',
    showParents: 'Eltern von {name} anzeigen',
    loadingFailed: 'Die Abstammung konnte nicht geladen werden.',
  },
  nameOverrideHint: 'Der gebräuchliche Name',
  segmentNameHint: 'Format: dreistellige Nummer. Beispiel: {example}',
  explainer: {
    examples: 'Beispiele:',
    1: {
      base: 'Folgt dem {pattern} {placeholder}, wobei {lot} der Name und {cultivarPlaceholder} eine dreistellige Zahl ist.',
      pattern: 'Format',
    },
    2: {
      base: '{hint}: Verwende den Auto-Ausfüllen-Button.',
      hint: 'Tipp',
    },
  },
};
