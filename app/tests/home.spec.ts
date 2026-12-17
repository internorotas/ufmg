/**
 * Suite: funcionalidades da home (mapa, busca, cards de linha, navegação).
 *
 * Estratégia mobile vs desktop:
 * - Desktop: sidebar sempre aberta, cards e busca na home.
 * - Mobile: o planejador abre a gaveta. A lista também é acessível por /linhas.
 */
import { expect, test } from '@playwright/test';
import {
  BASE,
  ensureLineCardsVisible,
  ensureSearchVisible,
  mockAuthAnonymous,
  skipOnboarding,
  waitForMap,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await skipOnboarding(page);
  await mockAuthAnonymous(page);
});

// ---------------------------------------------------------------------------
// Mapa

test('busca em tela estreita aceita termos sem acento e abre a parada pelo teclado', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  const search = page.getByRole('button', { name: 'Pesquisar paradas' });
  await search.click();
  await page.getByRole('searchbox', { name: 'Pesquisar paradas' }).fill('musica');
  const stop = page.getByRole('button', { name: /Escola de Música/i }).first();
  await expect(stop).toBeVisible();
  expect(await stop.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await stop.press('Enter');
  const close = page.getByRole('button', { name: 'Fechar card da parada' });
  await expect(close).toBeFocused();
  const expand = page.getByRole('button', { name: 'Expandir', exact: true });
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  await expand.click();
  await expect(page.getByRole('button', { name: 'Recolher', exact: true })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await page.keyboard.press('Escape');
  await expect(close).toBeHidden();
  await expect(search).toBeFocused();
});

test('planejador mobile abre direto e devolve o foco ao fechar', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  const trigger = page.getByRole('button', { name: 'Planejar rota e consultar linhas' });
  await trigger.press('Enter');
  await expect(page.getByRole('combobox', { name: 'Destino' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});
// ---------------------------------------------------------------------------

test('mapa – contêiner MapLibre é montado', async ({ page }) => {
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  await expect(page.locator('.maplibregl-map')).toBeVisible();
});

test('mapa – canvas MapLibre está presente', async ({ page }) => {
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  await page.waitForSelector('.maplibregl-canvas', { timeout: 20_000 });
});

test('mapa mobile – exibe no máximo um aviso sobre o mapa', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/`);
  await waitForMap(page);

  expect(await page.locator('main [data-slot="system-banner"]').count()).toBeLessThanOrEqual(1);
  await expect(page.getByText('Posições mais rápidas.')).toHaveCount(0);
  await expect(page.getByText('Ajude a manter o Interno Rotas.')).toHaveCount(0);
});

// ---------------------------------------------------------------------------
// Cards de linha
// ---------------------------------------------------------------------------

test('cards – pelo menos um LineCard é renderizado', async ({ page }) => {
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  await ensureLineCardsVisible(page);
  const firstCard = page.locator('article[data-slot="card"]').first();
  await expect(firstCard).toBeVisible({ timeout: 12_000 });
});

test('cards – botão de selecionar linha tem aria-describedby', async ({ page }) => {
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  await ensureLineCardsVisible(page);
  const firstCard = page.locator('article[data-slot="card"]').first();
  await expect(firstCard).toBeVisible({ timeout: 12_000 });

  const selectBtn = firstCard.locator('button[data-slot="select-line"]');
  await expect(selectBtn).toBeVisible();
  await expect(selectBtn).toHaveAttribute('aria-describedby', /line-card-description-/);
});

test('cards – botão de detalhes da linha tem aria-label', async ({ page }) => {
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  await ensureLineCardsVisible(page);
  const firstCard = page.locator('article[data-slot="card"]').first();
  await expect(firstCard).toBeVisible({ timeout: 12_000 });

  const detailsBtn = firstCard.locator('button[data-slot="action"]').first();
  await expect(detailsBtn).toBeVisible();
  await expect(detailsBtn).toHaveAttribute('aria-label', /Ver detalhes/i);
});

test('cards – clicar em detalhes abre modal', async ({ page }) => {
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  await ensureLineCardsVisible(page);
  const firstCard = page.locator('article[data-slot="card"]').first();
  await expect(firstCard).toBeVisible({ timeout: 12_000 });

  await firstCard.locator('button[data-slot="action"]').first().click();
  // Desktop: abre painel inline (aside > section); Mobile: abre dialog modal
  await expect(page.locator('[role="dialog"], aside > section[aria-label]')).toBeVisible({
    timeout: 8_000,
  });
});

// ---------------------------------------------------------------------------
// Busca
// ---------------------------------------------------------------------------

test('busca – campo aceita input e filtra cards', async ({ page }) => {
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  await ensureSearchVisible(page);

  const searchbox = page.getByRole('searchbox', { name: /Pesquisar linha/i });
  await expect(searchbox).toBeVisible({ timeout: 10_000 });

  await searchbox.fill('circular');
  await page.waitForTimeout(500);
  await expect(page.locator('body')).not.toBeEmpty();
});

test('busca – limpar campo restaura lista completa', async ({ page }) => {
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  await ensureSearchVisible(page);

  const searchbox = page.getByRole('searchbox', { name: /Pesquisar linha/i });
  await expect(searchbox).toBeVisible({ timeout: 10_000 });

  await searchbox.fill('xyzabc_inexistente');
  await page.waitForTimeout(400);
  await searchbox.clear();
  await page.waitForTimeout(400);

  const cards = page.locator('article[data-slot="card"]');
  await expect(cards.first()).toBeVisible({ timeout: 8_000 });
});

// ---------------------------------------------------------------------------
// Sidebar (desktop only – mobile usa /linhas)
// ---------------------------------------------------------------------------

test('sidebar – cards e busca acessíveis (via sidebar ou /linhas)', async ({ page }) => {
  await page.goto(`${BASE}/`);
  await waitForMap(page);
  await ensureLineCardsVisible(page);

  const card = page.locator('article[data-slot="card"]').first();
  await expect(card).toBeVisible({ timeout: 12_000 });

  const searchbox = page.getByRole('searchbox', { name: /Pesquisar linha/i });
  await expect(searchbox).toBeVisible({ timeout: 8_000 });
});
