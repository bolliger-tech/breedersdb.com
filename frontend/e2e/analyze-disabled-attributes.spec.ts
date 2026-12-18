import type { Page } from '@playwright/test';
import { expect, test } from './support/fixtures';
import {
  addBaseFilterRule,
  addResultColumn,
  openAnalyzePage,
  saveNameDialog,
  searchFilterColumn,
  searchResultColumn,
} from './support/analyze';
import { adminGql } from './support/graphql';
import { listRow } from './support/locators';

// Disabled attributes keep their values, so Analyze must still offer them
// (#376): as filter and result columns, marked as disabled, and saved
// analyses that use them must keep working.

// Before #376, a saved rule on a disabled attribute lost its column
// definition: it showed this error and no longer filtered.
async function expectAnalysisUnchanged(
  page: Page,
  attributeName: string,
  cultivarName: string,
) {
  await expect(page.getByText('Please select a column.')).toHaveCount(0);
  await expect(page.locator('.entity-list-table tbody tr')).toHaveCount(1);
  await expect(
    page.locator('.entity-list-table th').filter({ hasText: attributeName }),
  ).toHaveCount(1);
  await expect(
    listRow(page, cultivarName).getByText('42', { exact: true }),
  ).toBeVisible();
}

test('a saved analysis keeps working after its attribute is disabled', async ({
  page,
  seed,
}) => {
  const attribute = await seed.attribute({ dataType: 'INTEGER' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();
  await seed.attribution({
    formId: form.id,
    cultivarId: cultivar.id,
    values: [{ attributeId: attribute.id, dataType: 'INTEGER', value: 42 }],
  });
  const name = `E2E Analysis ${seed.uid()}`;

  await openAnalyzePage(page, '/#/cultivars/analyze/new');
  await addBaseFilterRule(
    page,
    `Attribute > ${attribute.name}`,
    'equals',
    '42',
  );
  await addResultColumn(page, attribute.name, `Attribute > ${attribute.name}`);
  await expectAnalysisUnchanged(page, attribute.name, cultivar.display_name);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await saveNameDialog(page, name);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(name);
  await seed.trackByName('analyze_filters', name);

  await adminGql(
    `mutation ($id: Int!) {
      update_attributes_by_pk(pk_columns: { id: $id }, _set: { disabled: true }) { id }
    }`,
    { id: attribute.id },
  );
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expectAnalysisUnchanged(page, attribute.name, cultivar.display_name);

  // Before #376, saving here dropped the rule's operator and the column for
  // good, so reopen the analysis from the stored state.
  // Wait for the save mutation: load states are sticky per document, so
  // waitForLoadState('networkidle') would resolve immediately here.
  const saved = page.waitForResponse(
    (resp) =>
      resp.url().includes('/graphql') &&
      (resp.request().postData() ?? '').includes('EditQuery'),
  );
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await saved;
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expectAnalysisUnchanged(page, attribute.name, cultivar.display_name);
});

test('disabled attributes are offered and marked in both pickers', async ({
  page,
  seed,
}) => {
  const attribute = await seed.attribute({
    dataType: 'INTEGER',
    disabled: true,
  });

  await openAnalyzePage(page, '/#/cultivars/analyze/new');

  const filterOption = await searchFilterColumn(page, 0, attribute.name);
  await expect(filterOption).toContainText(`Attribute > ${attribute.name}`);
  await expect(
    filterOption.getByText('Disabled', { exact: true }),
  ).toBeVisible();
  await filterOption.click();
  await expect(page.locator('.q-menu')).toHaveCount(0);
  await expect(page.getByText('Please select a column.')).toHaveCount(0);

  const resultOptions = await searchResultColumn(page, attribute.name);
  await expect(resultOptions).toHaveCount(7); // value + 6 aggregations
  for (const option of await resultOptions.all()) {
    await expect(option.getByText('Disabled', { exact: true })).toBeVisible();
  }
  await resultOptions.first().click();
  await expect(page.locator('.q-menu')).toHaveCount(0);
  await expect(
    page.locator('.entity-list-table th').filter({ hasText: attribute.name }),
  ).toHaveCount(1);
});
