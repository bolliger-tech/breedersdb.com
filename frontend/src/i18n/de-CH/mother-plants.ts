export const motherPlants = {
  title: 'Mutterpflanze | Mutterpflanzen',
  searchPlaceholder:
    'Suche nach Name, Etiketten-ID, Kreuzungsname oder Etiketten-ID der Pflanze',
  fields: {
    dateImpregnated: 'Datum Befruchtung',
    dateFruitsHarvested: 'Erntedatum der Früchte',
    numbFlowers: 'Anzahl Blüten',
    numbFruits: 'Anzahl Früchte',
    numbSeeds: 'Anzahl Samen',
    plant: 'Pflanze',
    pollen: 'Pollen',
    crossing: 'Kreuzung',
  },
  hints: {
    crossing:
      'Mutter-Cultivar: {motherCultivar}, Vater-Cultivar: {fatherCultivar}',
    plantCultivar: 'Cultivar der ausgewählten Pflanze: {cultivar}',
    pollenCultivar: 'Cultivar der ausgewählten Pollen: {cultivar}',
  },
  crossingMissingMotherCultivar:
    'Der Kreuzung muss ein Mutter-Cultivar zugewiesen sein, bevor es einer Mutterpflanze zugeordnet werden kann.',
  crossingPlantCultivarMismatch:
    'Das Cultivar der ausgewählten Pflanze ({plantCultivar}) entspricht nicht dem Mutter-Cultivar der Kreuzung ({crossingMotherPlantCultivar}).',
  crossingMissingFatherCultivar:
    'Der Kreuzung muss ein Vater-Cultivar zugewiesen sein, bevor ihren Mutterpflanzen Pollen zugeordnet werden können.',
  crossingPollenCultivarMismatch:
    'Das Cultivar der ausgewählten Pollen ({pollenCultivar}) entspricht nicht dem Vater-Cultivar der Kreuzung ({crossingFatherPlantCultivar}).',
};
