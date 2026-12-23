export const attributes = {
  title: 'Attribut | Attribute',
  columns: {
    dataType: 'Datentyp',
    description: 'Beschreibung',
    attributeType: 'Attributtyp',
    defaultValue: 'Standardwert',
    legend: 'Legende',
    cardinality: 'Wiederholung',
  },
  dataTypes: {
    text: 'Text',
    integer: 'Ganzzahl',
    float: 'Dezimalzahl',
    boolean: 'Boolescher Wert',
    date: 'Datum',
    photo: 'Foto',
    attachment: 'Anhang',
    rating: 'Bewertung',
    enum: 'Auswahl',
  },
  attributeTypes: {
    observation: 'Beobachtung',
    sample: 'Muster',
    treatment: 'Behandlung',
    other: 'Sonstiges',
  },
  cardinalities: {
    repeatable: 'Wiederholbar',
    uniqueBlock: 'Nur einmal – blockieren',
    uniqueReplace: 'Nur einmal – ersetzen',
  },
  cardinalityHint:
    'Ob ein Objekt mehr als einen Wert dieses Attributs haben kann',
  cardinalityCaptions: {
    repeatable: 'Du kannst dieses Attribut beliebig oft erfassen.',
    uniqueBlock: {
      base: 'Du kannst dieses Attribut nur einmal pro Objekt erfassen. {emphasis}.',
      emphasis: 'Ein erneutes Erfassen wird abgelehnt',
    },
    uniqueReplace: {
      base: 'Du kannst dieses Attribut nur einmal pro Objekt erfassen. Ein erneutes Erfassen {emphasis} (inklusive seiner Bemerkungen).',
      emphasis: 'ersetzt den bestehenden Wert',
    },
  },
  enumOptions: {
    label: 'Optionen',
    addOption: 'Option hinzufügen',
    optionPlaceholder: 'Option',
    preSelected: 'Vorausgewählt',
    disableExplainer:
      'Wenn du diese Option deaktivierst, kannst du sie bei neuen Attributierungen nicht mehr auswählen. Bestehende Attributierungen bleiben erhalten.',
    deleteUsedNotAllowed:
      'Diese Option wird verwendet und kann nicht gelöscht werden. Deaktiviere sie stattdessen, um sie für neue Attributierungen zu sperren.',
    noOptions: 'Füge mindestens eine Option hinzu.',
    duplicateLabel: 'Optionsbezeichnungen müssen eindeutig sein.',
  },
  disableExplainer:
    'Wenn du dieses Attribut deaktivierst, wird es beim Attributieren versteckt und du kannst es nicht mehr zu Formularen hinzufügen.',
  deleteConfirmation:
    'Dieses Attribut wurde noch nicht verwendet und wird daher dauerhaft gelöscht. Löschen?',
  preview: 'Vorschau',
  disabledPreviewMsg:
    'Dieses Attribut ist deaktiviert und kann nicht verwendet oder in der Vorschau angezeigt werden. Aktiviere es, um die Vorschau zu sehen.',
  min: 'Min',
  minLong: 'Minimalwert',
  max: 'Max',
  maxLong: 'Maximalwert',
  step: 'Schritt',
  stepExplainerFloat:
    'Die Präzision des Wertes. Zum Beispiel 0.1 ermöglicht die Werte 0.1, 0.2, 0.3 etc. 0.01 ermöglicht 0.01, 0.02, 0.03 etc.',
  stepExplainerInteger:
    'Der Abstand zwischen den Werten. Zum Beispiel erlaubt 2 die Werte 2, 4, 6, etc. (angenommen der Minimalwert sei 0).',
  noDefaultValue: '(kein Standardwert)',
  dataTypeChangeNotAllowed:
    'Da dieses Attribut bereits verwendet wurde, ist eine Änderung des Datentyps nicht mehr möglich. Lösche zuerst die Attributierungen oder erstelle ein neues Attribut mit dem gewünschten Datentyp.',
  cardinalityChangeNotAllowed:
    'Dieses Attribut kann nicht auf nur einmal beschränkt werden: {count} Objekt hat mehr als einen Wert davon. Entferne zuerst die Duplikate. | Dieses Attribut kann nicht auf nur einmal beschränkt werden: {count} Objekte haben mehr als einen Wert davon. Entferne zuerst die Duplikate.',
  validationRuleChangeNotAllowed:
    'Änderung nicht möglich: {count} bestehender Wert passt nicht zum neuen Minimalwert, Maximalwert und Schritt. Ändere oder lösche ihn zuerst. | Änderung nicht möglich: {count} bestehende Werte passen nicht zum neuen Minimalwert, Maximalwert und Schritt. Ändere oder lösche sie zuerst.',
  invalidRatingConfig:
    'Ungültige Konfiguration. Bitte überprüfe die Minimal- und Maximalwerte.',
};
