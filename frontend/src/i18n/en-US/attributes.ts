export const attributes = {
  title: 'Attribute | Attributes',

  columns: {
    dataType: 'Data type',
    description: 'Description',
    attributeType: 'Attribute type',
    defaultValue: 'Default value',
    legend: 'Legend',
    cardinality: 'Repetition',
  },

  dataTypes: {
    text: 'Text',
    integer: 'Integer',
    float: 'Decimal',
    boolean: 'Boolean',
    date: 'Date',
    photo: 'Photo',
    attachment: 'Attachment',
    rating: 'Rating',
    enum: 'Selection',
  },

  attributeTypes: {
    observation: 'Observation',
    sample: 'Sample',
    treatment: 'Treatment',
    other: 'Other',
  },

  cardinalities: {
    repeatable: 'Repeatable',
    uniqueBlock: 'Once only – block',
    uniqueReplace: 'Once only – replace',
  },

  cardinalityHint:
    'Whether an entity can have more than one value of this attribute',

  cardinalityCaptions: {
    repeatable: 'You can add this attribute any number of times.',
    uniqueBlock: {
      base: 'You can add this attribute only once per entity. {emphasis}.',
      emphasis: 'Adding it again is rejected',
    },
    uniqueReplace: {
      base: 'You can add this attribute only once per entity. Adding it again {emphasis} (including its notes).',
      emphasis: 'replaces the existing value',
    },
  },

  enumOptions: {
    label: 'Options',
    addOption: 'Add option',
    optionPlaceholder: 'Option',
    preSelected: 'Pre-selected',
    disableExplainer:
      "Disabled options can't be selected for new attributions. Existing attributions stay as they are.",
    deleteUsedNotAllowed:
      "This option is in use and can't be deleted. Disable it instead, so it can't be used in new attributions.",
    noOptions: 'Add at least one option.',
    duplicateLabel: 'Option labels must be unique.',
  },

  disableExplainer:
    'Disabling this attribute hides it when attributing and makes it impossible to add it to forms.',
  deleteConfirmation:
    "This attribute wasn't used yet and will therefore be permanently deleted. Are you sure?",

  preview: 'Preview',
  disabledPreviewMsg:
    "This attribute is disabled and can't be used or previewed. Enable it to see the preview.",

  min: 'Min',
  minLong: 'Minimum value',
  max: 'Max',
  maxLong: 'Maximum value',
  step: 'Step',
  stepExplainerFloat:
    'The precision of the value. For example, 0.1 will allow 0.1, 0.2, 0.3, etc. 0.01, will allow 0.01, 0.02, 0.03, etc.',
  stepExplainerInteger:
    'The distance between the values. For example, 2 will allow 2, 4, 6, etc. (assuming the minimum value is 0).',

  noDefaultValue: '(no default value)',

  dataTypeChangeNotAllowed:
    'Because this attribute was already used for some attributions, changing the data type is not allowed. Either delete the attributions first or create a new attribute with the desired data type.',

  cardinalityChangeNotAllowed:
    "Can't limit this attribute to once only: {count} entity has more than one value of it. Remove the duplicates first. | Can't limit this attribute to once only: {count} entities have more than one value of it. Remove the duplicates first.",

  validationRuleChangeNotAllowed:
    "Can't change this: {count} existing value doesn't match the new minimum value, maximum value and step. Change or delete it first. | Can't change this: {count} existing values don't match the new minimum value, maximum value and step. Change or delete them first.",

  invalidRatingConfig:
    'Invalid rating configuration. Please check the attributes minimum and maximum value.',
};
