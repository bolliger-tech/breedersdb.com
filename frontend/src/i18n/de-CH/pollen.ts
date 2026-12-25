export const pollen = {
  title: 'Pollen | Pollen',
  searchPlaceholder: 'Nach Namen, Etiketten-ID oder Cultivar suchen',
  fields: {
    cultivarName: 'Cultivar',
    dateHarvested: 'Erntedatum',
  },
  validation: {
    immutableCultivar:
      'Cultivar kann nicht mehr geändert werden, sobald die Pollen von einer Mutterpflanze referenziert wurden.',
    motherPlantsLoadError:
      'Die Mutterpflanzen dieser Pollen konnten nicht geladen werden, das Cultivar kann darum nicht geändert werden.',
  },
};
