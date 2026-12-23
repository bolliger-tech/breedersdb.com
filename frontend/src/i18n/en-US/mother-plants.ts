export const motherPlants = {
  title: 'Mother Plant | Mother Plants',

  searchPlaceholder:
    'Search by name, label ID, crossing name or plant label ID',

  fields: {
    dateImpregnated: 'Date impregnated',
    dateFruitsHarvested: 'Date fruits harvested',
    numbFlowers: 'Number of flowers',
    numbFruits: 'Number of fruits',
    numbSeeds: 'Number of seeds',
    plant: 'Plant',
    pollen: 'Pollen',
    crossing: 'Crossing',
  },

  hints: {
    crossing:
      'Mother cultivar: {motherCultivar}, father cultivar: {fatherCultivar}',
    plantCultivar: 'Cultivar of the selected plant: {cultivar}',
    pollenCultivar: 'Cultivar of the selected pollen: {cultivar}',
  },

  crossingMissingMotherCultivar:
    'The crossing must have a mother cultivar before it can be assigned to a mother plant.',
  crossingPlantCultivarMismatch:
    'The cultivar of the selected plant ({plantCultivar}) does not match the mother cultivar of the crossing ({crossingMotherPlantCultivar}).',
  crossingMissingFatherCultivar:
    'The crossing must have a father cultivar before pollen can be assigned to its mother plants.',
  crossingPollenCultivarMismatch:
    'The cultivar of the selected pollen ({pollenCultivar}) does not match the father cultivar of the crossing ({crossingFatherPlantCultivar}).',
};
