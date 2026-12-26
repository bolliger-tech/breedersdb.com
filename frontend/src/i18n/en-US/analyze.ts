export const analyze = {
  title: 'Analyze {entity}',

  header: {
    new: 'New Analysis',
    more: 'More',
    duplicate: 'Duplicate',
    showExplanation: 'Explain filters',
    hideExplanation: 'Hide explanations',
    analysis: 'analysis',
    addName: 'Save as …',
    addNote: 'Add note',
    leaveConfirmation: 'You have unsaved changes! Do you really want to leave?',
  },

  filter: {
    attributionFilter:
      'Filter criteria to select the attributions (cell values)',
    baseFilter: 'Filter criteria to select the {entityName} (table rows)',

    attribute: 'Attribute',

    noFilter:
      'No filter defined. All {entity} will be shown. Click the plus button below to add some filter criteria.',

    simplifiable: 'Unnecessary complexity detected.',
    simplify: 'Simplify filter',
    invalid: 'Invalid filter rules. Rectify or delete them.',
    valid: 'Congrats, all rules are valid.',

    explainer: {
      title: 'Explanation:',
      entity: 'The {entity} where {column} {operator} {term}',
      attribute:
        'The {entity} that have at least one attribution which satisfies: {column} {operator} {term}',
      attributeWithNoAttributions:
        'The {entity} that have either no {column} attribution or at least one which satisfies: {column} {operator} {term}',
      cultivarAttribute:
        'The cultivars that themselves or whose groups or plants have at least one attribution which satisfies: {column} {operator} {term}',
      cultivarAttributeWithNoAttributions:
        'The cultivars that, including their groups and plants, have either no {column} attribution or at least one which satisfies: {column} {operator} {term}',
      plantGroupAttribute:
        'The groups that themselves or whose plants have at least one attribution which satisfies: {column} {operator} {term}',
      plantGroupAttributeWithNoAttributions:
        'The groups that, including their plants, have either no {column} attribution or at least one which satisfies: {column} {operator} {term}',
      attributionValue:
        'The cell values whose attribution satisfies: {column} {operator} {term}',
      invalidRule: 'Invalid rule. Either complete, correct or delete it.',
    },

    error: {
      column: 'Please select a column.',
      operator: 'Please select an operator.',
      term: 'Please enter a valid term.',
    },

    column: 'Column',
    operator: 'Operator',
    term: 'Value',

    withNoAttributions:
      'Include {entities} without {attributeName} attributions.',

    operators: {
      equals: 'equals',
      notEquals: 'not equals',
      less: 'less than',
      lessOrEqual: 'less or equals',
      greater: 'greater than',
      greaterOrEqual: 'greater or equals',
      startsWith: 'starts with',
      startsNotWith: 'does not start with',
      contains: 'contains',
      notContains: 'does not contain',
      endsWith: 'ends with',
      notEndsWith: 'does not end with',
      empty: 'is empty',
      notEmpty: 'is not empty',
      hasPhoto: 'has photo',
      isTrue: 'is true',
      isFalse: 'is false',
      notAttributable: 'is NA',
      notNotAttributable: 'is not NA',

      add: 'Add',
      andFilter: 'and criterion',
      orFilter: 'or criterion',

      and: 'and',
      or: 'or',
    },
  },

  result: {
    title: 'Results',

    addColumnsFromForm: 'Add columns from form',
    columnsAdded: '{count} column added. | {count} columns added.',
    columnsAlreadyAdded:
      "The selected form's attributes are already in the list of columns. Scroll to the right to see all columns.",
    addColumnsFromFormHint:
      'Select a form. Its attributes will be added as columns to the results table.',

    aggregations: {
      count: 'Count',
      max: 'Max',
      min: 'Min',
      mean: 'Mean',
      median: 'Median',
      stdDev: 'SD',
      theCount: 'the count',
      theMax: 'the max',
      theMin: 'the min',
      theMean: 'the mean',
      theMedian: 'the median',
      theStdDev: 'the standard deviation',
    },

    aggTitle: '{value} is {theAggregation} of:',

    altPhoto: 'Photo taken {date} by {author}',
    photo: 'Photo',
    attachment: 'Attachment',
    downloadPhoto: 'Download photo',

    attributedEntity: 'Attributed {entity}',
    note: 'Note',

    about: {
      attribution: 'About this attribution',
      plant: 'About the plant',
      plantGroup: 'About the plant group',
      cultivar: 'About the cultivar',
      lot: 'About the lot',
    },
  },
};
