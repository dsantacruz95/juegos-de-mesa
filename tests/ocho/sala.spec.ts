import { expect, test } from '@playwright/test';

test('la página abre', async ({ page }) => {
  await page.goto('ocho-locos/');
  await expect(page.getByRole('heading', { name: 'Ocho locos' })).toBeVisible();
});
