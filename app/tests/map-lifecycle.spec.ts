import { expect, test } from '@playwright/test';
import { BASE, mockAuthAnonymous, skipOnboarding, waitForMap } from './helpers';

test('navegação preserva a instância e os recursos do mapa', async ({ page }, testInfo) => {
  await skipOnboarding(page);
  await mockAuthAnonymous(page);
  let tileRequests = 0;
  let resourceRequests = 0;
  page.on('request', (request) => {
    const url = request.url();
    if (/tile\.openstreetmap|basemaps\.cartocdn|tile\.openstreetmap/.test(url)) tileRequests++;
    if (['script', 'stylesheet', 'font'].includes(request.resourceType())) resourceRequests++;
  });
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  await expect(page.locator('.maplibregl-canvas')).toBeAttached();
  await page.evaluate(() => {
    const state = window as unknown as { mapCanvas: Element | null; mapCanvases: number };
    state.mapCanvas = document.querySelector('.maplibregl-canvas');
    state.mapCanvases = 1;
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) {
            state.mapCanvases += Number(node.matches('.maplibregl-canvas'));
            state.mapCanvases += node.querySelectorAll('.maplibregl-canvas').length;
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  const initialTiles = tileRequests;
  const initialResources = resourceRequests;
  for (const destination of ['Linhas', 'Próximos', 'Linhas']) {
    await page.getByRole('link', { name: destination, exact: true }).first().click();
    await page.getByRole('link', { name: 'Mapa', exact: true }).first().click();
    await waitForMap(page);
  }
  const result = await page.evaluate(() => {
    const state = window as unknown as { mapCanvas: Element | null; mapCanvases: number };
    return {
      initialCanvasRetained: state.mapCanvas === document.querySelector('.maplibregl-canvas'),
      canvases: state.mapCanvases,
    };
  });
  await testInfo.attach('map-navigation', {
    body: JSON.stringify({
      ...result,
      navigationTiles: tileRequests - initialTiles,
      navigationResources: resourceRequests - initialResources,
    }),
    contentType: 'application/json',
  });
  expect(result.initialCanvasRetained).toBe(true);
  expect(result.canvases).toBe(1);
  expect(tileRequests - initialTiles).toBe(0);
});
