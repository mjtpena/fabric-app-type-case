import { expect, test } from '@playwright/test';
import { openApp } from '@x10/shared/e2e';

const ALEX = 'Alex Rivera';

test.describe('Type Case smoke & acceptance criteria', () => {
  test('loads centrepiece, switches lenses, focuses Today item, and matches Register list (AC5)', async ({
    page,
  }, info) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await openApp(page, '/', ALEX);
    await expect(page.getByTestId('type-case-stage')).toBeVisible();

    // Switch lens
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Activity/ }).click();

    // Focus Today item
    if (info.project.name === 'phone') {
      await page.getByRole('button', { name: /^Today/ }).click();
    }
    await page.getByRole('button', { name: /dormant blocks ready to retire/i }).click();

    // Count dormant and retired blocks in the case
    const caseDormant = await page.locator('[data-state="dormant"]').count();
    const caseRetired = await page.locator('[data-state="retired"]').count();
    expect(caseDormant).toBe(17);
    expect(caseRetired).toBe(22);

    // Switch to Register list view and verify same counts (AC5)
    await page.getByRole('radio', { name: 'Register' }).click();
    await expect(page.getByText('Dormant (>90d)')).toBeVisible();
    await expect(page.getByText('17', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('22', { exact: true }).first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('accessions a new item and shows it in the register', async ({ page }) => {
    await openApp(page, '/accession', ALEX);
    await page.getByLabel('Item name').fill('Year-End Audit Lakehouse');
    await page.getByRole('button', { name: 'Accession item' }).click();
    await expect(page.getByText('Year-End Audit Lakehouse')).toBeVisible();
  });

  test('renders cleanly with ?nowebgl and shows Almanac Press forecast', async ({ page }) => {
    await openApp(page, '/?nowebgl', ALEX);
    await expect(page.getByTestId('type-case-stage')).toBeVisible();

    await openApp(page, '/press', ALEX);
    await expect(page.getByText('Seasonal capacity forecast')).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'OLS trend' })).toBeVisible();
  });
});
