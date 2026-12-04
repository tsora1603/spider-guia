import { expect, test, type Page } from '@playwright/test';

async function seedHome(page: Page, options: { progress?: Record<string, string>; baseline?: number; depth?: string; focusQuery?: string } = {}) {
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', route => route.fulfill({ status: 204, body: '' }));
  await page.addInitScript(({ progress, baseline, depth, focusQuery }) => {
    localStorage.setItem('aranha-reading-preferences-v1', JSON.stringify({
      version: 1, onboardingComplete: true, depth: depth || 'essential', focusQuery: focusQuery || '', readThrough: baseline || 0
    }));
    localStorage.setItem('aranha-progress-v1', JSON.stringify(progress || {}));
  }, options);
}

const storedProgress = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('aranha-progress-v1') || '{}'));
const storedBaseline = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('aranha-reading-preferences-v1') || '{}').readThrough);

test('Hoje: grade “Tudo até ela” confirma, cancela e desfaz preservando Extras, Sim e Pulei', async ({ page }) => {
  await seedHome(page, { baseline: 2, progress: { 2: 'Sim', 3: 'Pulei' } });
  await page.goto('/#hoje');
  const grid = page.locator('.home-grid');
  await expect(grid.getByRole('heading', { name: 'Marque o que já leu' })).toBeVisible();
  const tile = grid.locator('.home-tile[data-number="5"]');
  const before = await storedProgress(page);
  const confirm = page.locator('#confirmdlg');
  await grid.getByRole('button', { name: 'Tudo até ela' }).click();
  await expect(grid.getByRole('button', { name: 'Tudo até ela' })).toHaveAttribute('aria-pressed', 'true');
  await tile.click();
  await expect(confirm).toContainText('3 edições principais serão marcadas');
  await expect(confirm).toContainText('1 pulada');
  await expect(confirm).toContainText('Extras e volumes Panini não serão marcados');
  await confirm.getByRole('button', { name: 'Cancelar' }).click();
  await expect(confirm).toBeHidden();
  expect(await storedProgress(page)).toEqual(before);
  expect(await storedBaseline(page)).toBe(2);

  // Shift+clique faz o mesmo no modo “Só esta”.
  await grid.getByRole('button', { name: 'Só esta' }).click();
  await tile.click({ modifiers: ['Shift'] });
  await confirm.getByRole('button', { name: 'Marcar como lidas' }).click();
  await expect.poll(() => storedBaseline(page)).toBe(5);
  await expect.poll(() => storedProgress(page)).toMatchObject({ 2: 'Sim', 3: 'Pulei', 4: 'Sim', 5: 'Sim', 6: 'Sim' });
  expect((await storedProgress(page))['1']).toBeUndefined();
  await expect(tile).toHaveAttribute('aria-pressed', 'true');
  await expect(grid.locator('.home-tile[data-number="2"]')).toHaveClass(/is-skipped/);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect.poll(() => storedProgress(page)).toEqual(before);
  await expect.poll(() => storedBaseline(page)).toBe(2);
});

test('Hoje: um toque na grade alterna uma edição e a fase pode ser trocada', async ({ page }) => {
  await seedHome(page);
  await page.goto('/#hoje');
  const grid = page.locator('.home-grid');
  const tile = grid.locator('.home-tile[data-number="3"]');
  await expect(grid.locator('.home-tile[data-number="1"]')).toHaveClass(/is-next/);
  await tile.click();
  await expect.poll(async () => (await storedProgress(page))['4']).toBe('Sim');
  await expect(tile).toHaveAttribute('aria-pressed', 'true');
  await expect(grid).toContainText('1 de 38 lidas nesta fase');
  await tile.click();
  await expect.poll(async () => (await storedProgress(page))['4'] || 'Não').toBe('Não');

  await grid.getByRole('button', { name: 'Próxima fase' }).click();
  await expect(grid.locator('.home-tile').first()).toHaveAttribute('data-number', '39');
  // Fase 8 (DeMatteis, DeFalco e Byrne): a Saga do Clone usa volumes Panini.
  await grid.getByRole('combobox', { name: 'Fase exibida na grade' }).selectOption({ index: 7 });
  const panini = grid.locator('.home-tile.is-panini').first();
  await expect(panini).toHaveAccessibleName(/volume Panini/);
  await panini.click();
  await expect(page).toHaveURL(/#checklist\/hq\/\d+/);
  await expect(page.locator('.ck-row.is-selected')).toBeVisible();
});

test('Hoje: “Marquei como lida” avança a próxima leitura e pode ser desfeito', async ({ page }) => {
  await seedHome(page);
  await page.goto('/#hoje');
  const hero = page.locator('.home-next');
  await expect(hero).toContainText('The Amazing Spider-Man (1963) 1');
  await expect(page.locator('.home-upnext')).toContainText('#2');
  await hero.getByRole('button', { name: 'Marquei como lida' }).click();
  await expect.poll(async () => (await storedProgress(page))['2']).toBe('Sim');
  await expect(hero).toContainText('The Amazing Spider-Man (1963) 2');
  const toast = page.locator('.toast').filter({ hasText: 'marcada como lida' }).last();
  await toast.getByRole('button', { name: 'Desfazer' }).click();
  await expect.poll(async () => (await storedProgress(page))['2'] || 'Não').toBe('Não');
  await expect(hero).toContainText('The Amazing Spider-Man (1963) 1');
  await hero.getByRole('button', { name: 'Pular' }).click();
  await expect(page.locator('#skipdlg')).toBeVisible();
});

test('Hoje: progresso do plano diferencia lidas, puladas e pendentes; plano configurável', async ({ page }) => {
  await seedHome(page, { progress: { 2: 'Sim', 3: 'Pulei' }, depth: 'complete' });
  await page.goto('/#hoje');
  const progress = page.locator('.home-plan');
  await expect(progress).toContainText('Plano ativo · Completo');
  await expect(progress).toContainText('pulada');
  await expect(progress).toContainText('por ler');
  await expect(page.getByRole('button', { name: /Plano: Completo/ })).toBeVisible();
  await page.getByRole('button', { name: /Plano: Completo/ }).click();
  await expect(page).toHaveURL(/#configuracoes/);
  await expect(page.locator('#account-read-through')).toHaveCount(0);
});

test('Hoje: plano de foco sem resultados não bloqueia alteração de preferências', async ({ page }) => {
  await seedHome(page, { depth: 'focus', focusQuery: 'zzzz-sem-leituras-9876' });
  await page.goto('/#hoje');
  await expect(page.getByText('Nenhuma leitura encontrada para este plano')).toBeVisible();
  await page.getByRole('button', { name: 'Ajustar preferências' }).click();
  await expect(page).toHaveURL(/#configuracoes/);
});

test('Hoje: ação de registro acessível no mobile e sem overflow', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await seedHome(page);
  await page.goto('/#hoje');
  await expect(page.locator('.home-next')).toBeVisible();
  await expect(page.locator('.home-upto')).toBeVisible();
  await page.getByRole('button', { name: 'Tudo até ela' }).click();
  await expect(page.locator('.home-tile[data-number="5"]')).toHaveAccessibleName(/até a #5/);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`Hoje: responsividade e ações acessíveis em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await seedHome(page);
    await page.goto('/#hoje');
    await expect(page.locator('.home-next')).toBeVisible();
    await expect(page.locator('.home-upto')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const target of [page.getByRole('button', { name: 'Marquei como lida' }), page.locator('.home-tile').first(), page.getByRole('button', { name: 'Próxima fase' })]) {
      const box = (await target.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
  });
}
