export const crossings = {
  title: 'Crossing | Crossings',
  searchPlaceholder: 'Search by name or label ID',

  fields: {
    motherCultivar: 'Mother Cultivar',
    fatherCultivar: 'Father Cultivar',
  },

  nameExplainer:
    "Typically, the name consists of the mother's and father's acronyms. Adhering to this convention also prevents duplicate crossings.",

  autoFillName: 'Auto-fill',
  acronymsLoadError: 'Failed to load cultivar data. Auto-fill not available.',

  validation: {
    parentDescendsFromCrossing:
      "This cultivar descends from this crossing, so it can't be its parent.",
    fatherPollenCultivarMismatch:
      "The selected cultivar ({fatherCultivar}) does not match the cultivar of the pollen of the crossing's mother plants ({pollenCultivar}).",
    severalPollenCultivars:
      "The crossing's mother plants have pollen of several cultivars ({pollenCultivars}), so the father cultivar can't be set.",
  },

  hints: {
    readonlyCultivar:
      "Mother plants rely on this crossing, therefore the value can't be changed.",
  },
};
