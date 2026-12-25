export const pollen = {
  title: 'Pollen | Pollen',
  searchPlaceholder: 'Search by name, label ID or cultivar',

  fields: {
    cultivarName: 'Cultivar',
    dateHarvested: 'Date harvested',
  },

  validation: {
    immutableCultivar:
      'Cultivar cannot be changed, once the pollen is used in a mother plant.',
    motherPlantsLoadError:
      "Failed to load the pollen's mother plants, therefore the cultivar can't be changed.",
  },
};
