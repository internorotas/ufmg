import { expect, test } from '@playwright/test';
import { BASE, mockAuthAnonymous, skipOnboarding, waitForMap } from './helpers';

test('restaura o enquadramento ao voltar das telas de linhas e horários', async ({ page }) => {
  await skipOnboarding(page);
  await mockAuthAnonymous(page);
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  const marker = page.locator('.maplibregl-marker').first();
  await expect(marker).toBeAttached();
  const initial = await marker.getAttribute('style');
  await page.getByRole('button', { name: 'Aumentar zoom' }).click();
  await expect.poll(() => marker.getAttribute('style')).not.toBe(initial);
  await page.waitForTimeout(1000);
  const zoomed = await marker.getAttribute('style');
  for (const destination of ['Linhas', 'Próximos', 'Linhas']) {
    await page.getByRole('link', { name: destination, exact: true }).first().click();
    await page.getByRole('link', { name: 'Mapa', exact: true }).first().click();
    await waitForMap(page);
    await expect.poll(() => marker.getAttribute('style')).toBe(zoomed);
  }
});
