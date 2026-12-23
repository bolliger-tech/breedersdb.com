import { afterEach, describe, it, expect } from 'vitest';
import AnalyzeFilterRuleExplainer from './AnalyzeFilterRuleExplainer.vue';
import { BaseTable } from './filterNode';
import { FilterRule } from './filterRule';
import { FilterRuleColumn } from './filterRuleColumn';
import { FilterOperatorValue, FilterRuleOperator } from './filterRuleOperator';
import { FilterRuleTerm } from './filterRuleTerm';
import { i18n } from 'src/boot/i18n';
import type { Locale } from 'src/composables/useI18n';
import { ColumnTypes } from 'src/utils/columnTypes';
import { addQuasarPlugins, mount } from 'src/utils/testHelpers';

addQuasarPlugins();

const locale = i18n.global.locale as unknown as { value: Locale };
const initialLocale = locale.value;

afterEach(() => {
  locale.value = initialLocale;
});

function createNameRule(tableName: string) {
  return new FilterRule({
    column: new FilterRuleColumn({
      tableName,
      tableColumnName: 'name',
      tableLabel: 'Table',
      tableColumnLabel: 'Name',
      schema: {
        type: ColumnTypes.String,
        allowEmpty: false,
        validation: { maxLen: 45, pattern: null },
      },
    }),
    operator: new FilterRuleOperator({ value: FilterOperatorValue.StartsWith }),
    term: new FilterRuleTerm({ value: 'X' }),
  });
}

function createAttributeRule(includeEntitiesWithoutAttributions: boolean) {
  return new FilterRule({
    column: new FilterRuleColumn({
      tableName: 'attributes',
      tableColumnName: '1',
      tableLabel: 'Attribute',
      tableColumnLabel: 'Vigor',
      schema: {
        type: ColumnTypes.Integer,
        allowEmpty: false,
        validation: { min: 0, max: 100, step: 1 },
      },
    }),
    operator: new FilterRuleOperator({ value: FilterOperatorValue.Greater }),
    term: new FilterRuleTerm({ value: '5' }),
    includeEntitiesWithoutAttributions,
  });
}

function createAttributionDateRule() {
  return new FilterRule({
    column: new FilterRuleColumn({
      tableName: 'cached_attributions',
      tableColumnName: 'date_attributed',
      tableLabel: 'Attribution',
      tableColumnLabel: 'Date',
      schema: { type: ColumnTypes.Date, allowEmpty: false },
    }),
    operator: new FilterRuleOperator({ value: FilterOperatorValue.Greater }),
    term: new FilterRuleTerm({ value: '2025-01-01' }),
  });
}

function explain(rule: FilterRule, baseTable: BaseTable, language: Locale) {
  locale.value = language;
  const wrapper = mount(AnalyzeFilterRuleExplainer, {
    props: { rule, baseTable },
  });
  const title = wrapper.get('strong').element;
  return title.nextSibling?.textContent?.trim();
}

const attributionDate = new Date('2025-01-01').toLocaleDateString();

describe('AnalyzeFilterRuleExplainer', () => {
  it.each([
    {
      name: 'a column of the base table',
      rule: createNameRule('plants'),
      baseTable: BaseTable.Plants,
      en: 'The plants where Name starts with X',
      de: 'Pflanzen, bei denen gilt: Name beginnt mit X',
    },
    {
      name: 'a column of the base table on cultivars',
      rule: createNameRule('cultivars'),
      baseTable: BaseTable.Cultivars,
      en: 'The cultivars where Name starts with X',
      de: 'Cultivare, bei denen gilt: Name beginnt mit X',
    },
    {
      name: 'an attribute',
      rule: createAttributeRule(false),
      baseTable: BaseTable.Plants,
      en: 'The plants that have at least one attribution which satisfies: Vigor greater than 5',
      de: 'Pflanzen mit mindestens einer Attributierung, die folgende Bedingung erfüllt: Vigor grösser als 5',
    },
    {
      name: 'an attribute, including entities without attributions',
      rule: createAttributeRule(true),
      baseTable: BaseTable.Plants,
      en: 'The plants that have either no Vigor attribution or at least one which satisfies: Vigor greater than 5',
      de: 'Pflanzen ohne Vigor-Attributierung oder mit mindestens einer, die folgende Bedingung erfüllt: Vigor grösser als 5',
    },
    {
      name: 'an attribute on cultivars',
      rule: createAttributeRule(false),
      baseTable: BaseTable.Cultivars,
      en: 'The cultivars that themselves or whose groups or plants have at least one attribution which satisfies: Vigor greater than 5',
      de: 'Cultivare, die selbst oder deren Gruppen oder Pflanzen mindestens eine Attributierung haben, die folgende Bedingung erfüllt: Vigor grösser als 5',
    },
    {
      name: 'an attribute on cultivars, including entities without attributions',
      rule: createAttributeRule(true),
      baseTable: BaseTable.Cultivars,
      en: 'The cultivars that, including their groups and plants, have either no Vigor attribution or at least one which satisfies: Vigor greater than 5',
      de: 'Cultivare, die inklusive ihrer Gruppen und Pflanzen entweder keine Vigor-Attributierung haben oder mindestens eine, die folgende Bedingung erfüllt: Vigor grösser als 5',
    },
    {
      name: 'an attribute on plant groups',
      rule: createAttributeRule(false),
      baseTable: BaseTable.PlantGroups,
      en: 'The groups that themselves or whose plants have at least one attribution which satisfies: Vigor greater than 5',
      de: 'Gruppen, die selbst oder deren Pflanzen mindestens eine Attributierung haben, die folgende Bedingung erfüllt: Vigor grösser als 5',
    },
    {
      name: 'an attribute on plant groups, including entities without attributions',
      rule: createAttributeRule(true),
      baseTable: BaseTable.PlantGroups,
      en: 'The groups that, including their plants, have either no Vigor attribution or at least one which satisfies: Vigor greater than 5',
      de: 'Gruppen, die inklusive ihrer Pflanzen entweder keine Vigor-Attributierung haben oder mindestens eine, die folgende Bedingung erfüllt: Vigor grösser als 5',
    },
    {
      name: 'a column of the attribution',
      rule: createAttributionDateRule(),
      baseTable: BaseTable.Attributions,
      en: `The cell values whose attribution satisfies: Date greater than ${attributionDate}`,
      de: `Zellenwerte, deren Attributierung folgende Bedingung erfüllt: Date grösser als ${attributionDate}`,
    },
  ])('explains a rule on $name', ({ rule, baseTable, en, de }) => {
    expect(explain(rule, baseTable, 'en-US')).toBe(en);
    expect(explain(rule, baseTable, 'de-CH')).toBe(de);
  });
});
