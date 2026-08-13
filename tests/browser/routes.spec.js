import { expect, test } from '@playwright/test';

test('serves the bounded overview and method routes from the Pages subpath', async ({ page }) => {
  const resources = [];
  page.on('response', (response) => resources.push(response.url()));
  await page.goto('#/overview');
  await expect(page.getByText('SYNTHETIC_OFFLINE_NOT_CHESSCON')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Vehicle presentation moves before the crane demand point.' })).toBeVisible();
  expect(resources.some((url) => url.includes('ReplicationScene'))).toBe(false);

  await page.goto('#/method');
  await expect(page.getByRole('heading', { name: 'One offline synthetic discrete-event study, rendered without browser-side recomputation.' })).toBeVisible();
});

test('loads three-dimensional playback only on a trace route', async ({ page }) => {
  const resources = [];
  page.on('response', (response) => resources.push(response.url()));
  await page.goto('#/replication');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByText('Illustrative terminal geometry only.')).toBeVisible();
  expect(resources.some((url) => url.includes('ReplicationScene'))).toBe(true);
});
