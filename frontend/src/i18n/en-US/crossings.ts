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
  },

  hints: {
    readonlyCultivar:
      "Mother plants rely on this crossing, therefore the value can't be changed.",
    motherPlantsLoadError:
      "Failed to load the crossing's mother plants, therefore the value can't be changed.",
  },
};
