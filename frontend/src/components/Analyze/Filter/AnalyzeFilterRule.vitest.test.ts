import { describe, expect, it } from 'vitest';
import { defineComponent, reactive } from 'vue';
import AnalyzeFilterRule from './AnalyzeFilterRule.vue';
import AnalyzeFilterRuleColumn from './AnalyzeFilterRuleColumn.vue';
import AnalyzeFilterRuleTerm from './AnalyzeFilterRuleTerm.vue';
import { BaseTable, FilterConjunction, FilterNode } from './filterNode';
import { FilterRule, type FilterRuleSchema } from './filterRule';
import { FilterRuleColumn } from './filterRuleColumn';
import { FilterOperatorValue, FilterRuleOperator } from './filterRuleOperator';
import { FilterRuleTerm } from './filterRuleTerm';
import { useExplainFilters } from '../useExplainFilters';
import { ColumnTypes } from 'src/utils/columnTypes';
import { addQuasarPlugins, mount } from 'src/utils/testHelpers';

addQuasarPlugins();

const TERM_ERROR = 'Please enter a valid term.';

function createColumn(name: string, schema: FilterRuleSchema) {
  return new FilterRuleColumn({
    tableName: 'plants',
    tableColumnName: name,
    tableLabel: 'Plant',
    tableColumnLabel: name,
    schema,
  });
}

const textColumn = createColumn('text', {
  type: ColumnTypes.String,
  allowEmpty: true,
  validation: { maxLen: 45, pattern: null },
});

const integerColumn = createColumn('integer', {
  type: ColumnTypes.Integer,
  allowEmpty: true,
  validation: { min: 0, max: 100, step: 1 },
});

const TestComponent = defineComponent({
  components: { AnalyzeFilterRule },
  inheritAttrs: false,
  setup: () => useExplainFilters().provide(),
  template: '<AnalyzeFilterRule v-bind="$attrs" />',
});

function mountRule(term: string) {
  const root = FilterNode.FilterRoot({
    baseTable: BaseTable.Plants,
    childrensConjunction: FilterConjunction.And,
  });
  const node = reactive(
    FilterNode.FilterLeaf({
      parent: root,
      filterRule: new FilterRule({
        column: textColumn,
        operator: new FilterRuleOperator({ value: FilterOperatorValue.Equal }),
        term: new FilterRuleTerm({ value: term }),
      }),
    }),
  ) as FilterNode;

  const wrapper = mount(TestComponent, {
    props: {
      columns: [textColumn, integerColumn],
      node,
      conjunction: FilterConjunction.And,
    },
  });
  const termField = wrapper.getComponent(AnalyzeFilterRuleTerm);

  return {
    node,
    termField,
    termInput: termField.get('input'),
    changeColumn: async (column: FilterRuleColumn) => {
      wrapper
        .getComponent(AnalyzeFilterRuleColumn)
        .vm.$emit('update:modelValue', column);
      await wrapper.vm.$nextTick();
    },
  };
}

describe('AnalyzeFilterRule', () => {
  it('keeps a text as invalid value when the column changes to an integer', async () => {
    const { node, termField, termInput, changeColumn } = mountRule('');
    await termInput.setValue('12abc');
    expect(node.isValid()).toBe(true);

    await changeColumn(integerColumn);

    expect(node.isValid()).toBe(false);
    expect(termField.text()).toContain(TERM_ERROR);

    await changeColumn(textColumn);

    expect(node.isValid()).toBe(true);
    expect(termField.text()).not.toContain(TERM_ERROR);
    expect(termInput.element.value).toBe('12abc');
  });

  it('shows the error of a loaded value that the user did not edit', async () => {
    const { termField, changeColumn } = mountRule('12abc');

    await changeColumn(integerColumn);

    expect(termField.text()).toContain(TERM_ERROR);
  });
});
