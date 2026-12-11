import { expect, test } from './support/fixtures';
import {
  addBaseFilterRule,
  addResultColumn,
  openAnalyzePage,
  selectFilterOperator,
} from './support/analyze';
import { listRow } from './support/locators';

// Not attributable ("NA") values in Analyze: shown as NA, found with the
// NA / Not NA operators, and never matched by value comparisons or by
// "is not empty". Not recorded at all ("empty") is not the same as NA.

test('NA values are shown as NA and filtered apart from values and empty', async ({
  page,
  seed,
}) => {
  const rating = await seed.attribute({ dataType: 'RATING' });
  const form = await seed.attributionForm([{ id: rating.id }]);
  // the cultivars share a lot so a name-prefix rule pins the result set
  const lot = await seed.lot();
  const withValue = await seed.cultivar({ lotId: lot.id });
  const withNA = await seed.cultivar({ lotId: lot.id });
  const withoutAttribution = await seed.cultivar({ lotId: lot.id });
  await seed.attribution({
    formId: form.id,
    cultivarId: withValue.id,
    values: [{ attributeId: rating.id, dataType: 'RATING', value: 5 }],
  });
  await seed.attribution({
    formId: form.id,
    cultivarId: withNA.id,
    values: [{ attributeId: rating.id, notAttributable: true }],
  });

  const rows = page.locator('.entity-list-table tbody tr');

  await openAnalyzePage(page, '/#/cultivars/analyze/new');
  await addBaseFilterRule(
    page,
    'Cultivar > Name',
    'starts with',
    lot.full_name,
  );
  await addResultColumn(page, rating.name, `Attribute > ${rating.name}`);
  await expect(rows).toHaveCount(3);
  await expect(listRow(page, withNA.display_name)).toContainText('NA');

  // NA: only the NA value
  await addBaseFilterRule(page, `Attribute > ${rating.name}`, 'is NA');
  await expect(
    page.getByText(
      `at least one attribution which satisfies: ${rating.name} is NA`,
    ),
  ).toBeVisible();
  await expect(listRow(page, withNA.display_name)).toHaveCount(1);
  await expect(rows).toHaveCount(1);

  // Not NA: only the real value
  await selectFilterOperator(page, 'is not NA');
  await expect(listRow(page, withValue.display_name)).toHaveCount(1);
  await expect(rows).toHaveCount(1);

  // a value comparison that every rating satisfies does not match NA
  await selectFilterOperator(page, 'greater or equals');
  await page.getByLabel('Value', { exact: true }).last().fill('1');
  await expect(listRow(page, withValue.display_name)).toHaveCount(1);
  await expect(rows).toHaveCount(1);

  // adding the cultivars without a recorded value (empty) adds only those,
  // not the NA one
  await page
    .getByText(`Include cultivars without ${rating.name} attributions.`)
    .click();
  await expect(listRow(page, withValue.display_name)).toHaveCount(1);
  await expect(listRow(page, withoutAttribution.display_name)).toHaveCount(1);
  await expect(rows).toHaveCount(2);
});

test('is not empty does not match NA values', async ({ page, seed }) => {
  const attachment = await seed.attribute({ dataType: 'ATTACHMENT' });
  const form = await seed.attributionForm([{ id: attachment.id }]);
  const lot = await seed.lot();
  const withValue = await seed.cultivar({ lotId: lot.id });
  const withNA = await seed.cultivar({ lotId: lot.id });
  await seed.attribution({
    formId: form.id,
    cultivarId: withValue.id,
    values: [
      {
        attributeId: attachment.id,
        dataType: 'ATTACHMENT',
        value: `${'a'.repeat(64)}.pdf`,
      },
    ],
  });
  await seed.attribution({
    formId: form.id,
    cultivarId: withNA.id,
    values: [{ attributeId: attachment.id, notAttributable: true }],
  });

  const rows = page.locator('.entity-list-table tbody tr');

  await openAnalyzePage(page, '/#/cultivars/analyze/new');
  await addBaseFilterRule(
    page,
    'Cultivar > Name',
    'starts with',
    lot.full_name,
  );
  await expect(rows).toHaveCount(2);

  await addBaseFilterRule(
    page,
    `Attribute > ${attachment.name}`,
    'is not empty',
  );
  await expect(listRow(page, withValue.display_name)).toHaveCount(1);
  await expect(rows).toHaveCount(1);
});
