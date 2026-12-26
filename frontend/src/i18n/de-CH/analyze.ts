export const analyze = {
  title: '{entity} analysieren',
  header: {
    new: 'Neue Analyse',
    more: 'Mehr',
    duplicate: 'Duplizieren',
    showExplanation: 'Filter erklären',
    hideExplanation: 'Erklärungen ausblenden',
    analysis: 'Analyse',
    addName: 'Speichern als …',
    addNote: 'Bemerkung hinzufügen',
    leaveConfirmation:
      'Du hast ungespeicherte Änderungen! Möchtest du die Seite wirklich verlassen?',
  },
  filter: {
    attributionFilter:
      'Filterkriterien, um die Attributierungen (Zellenwerte) auszuwählen',
    baseFilter:
      'Filterkriterien, um die {entityName} (Tabellenzeilen) auszuwählen',
    attribute: 'Attribut',
    noFilter:
      'Kein Filter definiert. Alle {entity} werden angezeigt. Klicke auf den Plus-Button, um Filterkriterien hinzuzufügen.',
    simplifiable: 'Unnötige Komplexität erkannt.',
    simplify: 'Filter vereinfachen',
    invalid: 'Ungültige Filterregeln. Korrigiere oder lösche sie.',
    valid: 'Glückwunsch, alle Regeln sind gültig.',
    explainer: {
      title: 'Erklärung:',
      entity: '{entity}, bei denen gilt: {column} {operator} {term}',
      attribute:
        '{entity} mit mindestens einer Attributierung, die folgende Bedingung erfüllt: {column} {operator} {term}',
      attributeWithNoAttributions:
        '{entity} ohne {column}-Attributierung oder mit mindestens einer, die folgende Bedingung erfüllt: {column} {operator} {term}',
      cultivarAttribute:
        'Cultivare, die selbst oder deren Gruppen oder Pflanzen mindestens eine Attributierung haben, die folgende Bedingung erfüllt: {column} {operator} {term}',
      cultivarAttributeWithNoAttributions:
        'Cultivare, die inklusive ihrer Gruppen und Pflanzen entweder keine {column}-Attributierung haben oder mindestens eine, die folgende Bedingung erfüllt: {column} {operator} {term}',
      plantGroupAttribute:
        'Gruppen, die selbst oder deren Pflanzen mindestens eine Attributierung haben, die folgende Bedingung erfüllt: {column} {operator} {term}',
      plantGroupAttributeWithNoAttributions:
        'Gruppen, die inklusive ihrer Pflanzen entweder keine {column}-Attributierung haben oder mindestens eine, die folgende Bedingung erfüllt: {column} {operator} {term}',
      attributionValue:
        'Zellenwerte, deren Attributierung folgende Bedingung erfüllt: {column} {operator} {term}',
      invalidRule:
        'Ungültige Regel. Bitte vervollständige, korrigiere oder lösche sie.',
    },
    error: {
      column: 'Bitte Spalte auswählen.',
      operator: 'Bitte Operator auswählen.',
      term: 'Bitte gültigen Wert eingeben.',
    },
    column: 'Spalte',
    operator: 'Operator',
    term: 'Wert',
    withNoAttributions:
      'Inklusive {entities} ohne {attributeName}-Attributierungen.',
    operators: {
      equals: 'gleich',
      notEquals: 'nicht gleich',
      less: 'kleiner als',
      lessOrEqual: 'kleiner oder gleich',
      greater: 'grösser als',
      greaterOrEqual: 'grösser oder gleich',
      startsWith: 'beginnt mit',
      startsNotWith: 'beginnt nicht mit',
      contains: 'enthält',
      notContains: 'enthält nicht',
      endsWith: 'endet mit',
      notEndsWith: 'endet nicht mit',
      empty: 'ist leer',
      notEmpty: 'ist nicht leer',
      hasPhoto: 'hat Foto',
      isTrue: 'ist wahr',
      isFalse: 'ist falsch',
      notAttributable: 'ist NA',
      notNotAttributable: 'ist nicht NA',
      add: 'Hinzufügen',
      andFilter: 'UND-Kriterium',
      orFilter: 'ODER-Kriterium',
      and: 'und',
      or: 'oder',
    },
  },
  result: {
    title: 'Ergebnisse',
    addColumnsFromForm: 'Spalten aus Formular hinzufügen',
    columnsAdded: '{count} Spalte hinzugefügt. | {count} Spalten hinzugefügt.',
    columnsAlreadyAdded:
      'Die Attribute des ausgewählten Formulars sind bereits in der Ergebnistabelle. Scrolle nach rechts, um alle Spalten zu sehen.',
    addColumnsFromFormHint:
      'Wähle ein Formular. Dessen Attribute werden als Spalten zur Ergebnistabelle hinzugefügt.',
    aggregations: {
      count: 'Anzahl',
      max: 'Max',
      min: 'Min',
      mean: 'Durchschnitt',
      median: 'Median',
      stdDev: 'SD',
      theCount: 'die Anzahl',
      theMax: 'das Maximum',
      theMin: 'das Minimum',
      theMean: 'der Durchschnitt',
      theMedian: 'der Median',
      theStdDev: 'die Standardabweichung',
    },
    aggTitle: '{value} ist {theAggregation} von:',
    altPhoto: 'Foto vom {date} von {author}',
    photo: 'Foto',
    attachment: 'Anhang',
    downloadPhoto: 'Foto herunterladen',
    attributedEntity: 'Attributierte/s {entity}',
    note: 'Bemerkung',
    about: {
      attribution: 'Über diese Attributierung',
      plant: 'Über die Pflanze',
      plantGroup: 'Über die Gruppe',
      cultivar: 'Über das Cultivar',
      lot: 'Über das Los',
    },
  },
};
