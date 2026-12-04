import { expect, test, type Page } from '@playwright/test';

/**
 * Matriz única de layout: cada rota principal cabe na largura da tela.
 * 320 é o menor celular suportado; 899/900 é onde o menu passa da barra inferior
 * para a lateral; 1440 é o desktop largo.
 */
const ROUTES = [
  '#hoje',
  '#checklist',
  '#explorar/extras',
  '#explorar/clone',
  '#explorar/links',
  '#ajuda',
  '#ajuda/glossario',
  '#ajuda/fontes',
  '#ajuda/metodologia',
  '#configuracoes'
];

async function prepare(
  page: Page,
  theme: 'dark' | 'light' = 'dark',
  scale: 'default' | 'large' = 'default'
) {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' })
  );
  await page.route('https://fonts.gstatic.com/**', (route) =>
    route.fulfill({ status: 204, body: '' })
  );
  await page.addInitScript(
    ({ theme, scale }) => {
      localStorage.setItem(
        'aranha-reading-preferences-v1',
        JSON.stringify({
          version: 1,
          onboardingComplete: true,
          depth: 'essential',
          focusQuery: '',
          readThrough: 0
        })
      );
      localStorage.setItem(
        'aranha-design-preferences-v1',
        JSON.stringify({ version: 1, theme, fontScale: scale, focusMode: false })
      );
    },
    { theme, scale }
  );
}

async function everyRouteFits(page: Page) {
  for (const route of ROUTES) {
    await page.goto(`/${route}`);
    await expect(page.locator('main')).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), {
        message: `${route} extrapola a largura`
      })
      .toBe(true);
  }
}

for (const width of [320, 899, 900, 1440]) {
  test(`layout em ${width}px: menu, alvos da Hoje e rotas sem overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await prepare(page);
    await page.goto('/#hoje');
    const nav = page.locator('#nav');
    await expect(nav.locator('button')).toHaveCount(5);
    const position = await nav.evaluate((node) => getComputedStyle(node).position);
    if (width < 900) {
      expect(position).toBe('fixed');
      const bounds = (await nav.boundingBox())!;
      expect(Math.abs(bounds.y + bounds.height - 800)).toBeLessThanOrEqual(2);
      const sideHeight = await page
        .locator('.side')
        .evaluate((node) => node.getBoundingClientRect().height);
      expect(sideHeight).toBeLessThan(280); // regressão: regras antigas de 860–899px forçavam 100vh
    } else {
      expect(position).toBe('static');
      expect(await page.locator('.side').evaluate((node) => getComputedStyle(node).position)).toBe(
        'sticky'
      );
    }
    for (const target of [
      page.getByRole('button', { name: 'Marquei como lida' }),
      page.locator('.home-tile').first(),
      page.getByRole('button', { name: 'Próxima fase' })
    ]) {
      const box = (await target.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
    await everyRouteFits(page);
  });
}

for (const theme of ['dark', 'light'] as const) {
  test(`fonte grande e tema ${theme} cabem em 320px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await prepare(page, theme, 'large');
    await page.goto('/#hoje');
    await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'large');
    await everyRouteFits(page);
  });
}
