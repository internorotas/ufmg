import { expect, test } from '@playwright/test';
import { BASE, mockAuthAnonymous, skipOnboarding, waitForMap } from './helpers';

test('dados locais exibem ônibus estimado sem alegar perda de conexão', async ({ page }) => {
  await skipOnboarding(page);
  await mockAuthAnonymous(page);
  await page.clock.setFixedTime(new Date('2026-12-21T06:30:30-03:00'));
  await page.route('**/v1/transit/special-periods', (route) => route.fulfill({ status: 503 }));
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  await expect(page.getByText(/Dados de referência locais/)).toBeVisible();
  await expect(page.getByText(/Conexão perdida/)).toHaveCount(0);
  await expect(
    page.locator('.maplibregl-marker svg title').filter({ hasText: 'Ônibus' }).first(),
  ).toBeAttached();
});
