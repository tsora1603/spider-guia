import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('aranha-reading-preferences-v1', JSON.stringify({
    version: 1, onboardingComplete: true, depth: 'essential', focusQuery: '', readThrough: 0
  })));
});

async function openIssue(page: import('@playwright/test').Page, id: number) {
  await page.goto(`/#checklist/hq/${id}`);
  const row = page.locator(`#hq-${id}`);
  await expect(row).toBeVisible();
  return row;
}

test.describe('Etapa 3 — Links contextuais da leitura', () => {
  test('“Onde ler” mostra só o destino da edição, o trecho e o retorno', async ({ page }) => {
    const row = await openIssue(page, 2);
    await expect(row).not.toContainText('Onde encontrar no Brasil');
    await expect(row.locator('.reading-links-cta')).toHaveCount(0);
    const cta = page.locator('.ck-detail').getByRole('button', { name: 'Onde ler esta edição' });
    await expect(cta).toBeVisible();
    await cta.click();
    await expect(page).toHaveURL(/#explorar\/links\?hq=2&from=/);
    await expect(page.getByRole('button', { name: 'Links', pressed: true })).toBeVisible();
    const header = page.locator('.links-reading');
    await expect(header.getByRole('heading', { name: 'The Amazing Spider-Man (1963) #1' })).toBeVisible();
    await expect(header).toContainText('Procure por The Amazing Spider-Man (1963) #1');
    const cards = page.locator('.links-list .link-card');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toBeFocused();
    const match = cards.first().locator('.link-destination.is-match');
    await expect(match).toHaveCount(1);
    await expect(match).toContainText('Tem esta edição');
    await expect(match).toContainText('The Amazing Spider-Man (1963) #1–441');
    await page.getByRole('button', { name: 'Voltar à leitura' }).click();
    await expect(page).toHaveURL(/#checklist\/hq\/2/);
    await expect(page.locator('#hq-2')).toBeVisible();
  });

  test('Onde ler na Hoje volta para a Hoje', async ({ page }) => {
    await page.goto('/#hoje');
    await page.locator('.home-hero').getByRole('button', { name: 'Onde ler' }).click();
    await expect(page).toHaveURL(/#explorar\/links\?hq=\d+&from=%23hoje/);
    await expect(page.locator('.links-reading')).toBeVisible();
    await page.getByRole('button', { name: 'Voltar à leitura' }).click();
    await expect(page).toHaveURL(/#hoje$/);
  });

  test('aba Links volta a existir e lista todos os grupos', async ({ page }) => {
    await page.goto('/#explorar/extras');
    await page.getByRole('button', { name: 'Links', exact: true }).click();
    await expect(page).toHaveURL(/#explorar\/links$/);
    await expect(page.locator('.links-reading')).toHaveCount(0);
    await expect(page.locator('.links-list .link-card')).toHaveCount(34);
  });

  test('Links para Extras usam fichas específicas e voltam ao conjunto', async ({ page }) => {
    await page.goto('/#explorar/extras?extra=256-257-258');
    const card = page.locator('[data-explore-target="extra"]');
    await expect(card).toContainText('Marvel Team-Up');
    await expect(card.getByRole('button', { name: 'Ver links desta leitura' })).toBeVisible();
    await expect(card).not.toContainText('Edição brasileira:');
    await card.getByRole('button', { name: 'Ver links desta leitura' }).click();
    await expect(page).toHaveURL(/#explorar\/links\?extra=30&from=/);
    await expect(page.locator('.link-card.is-targeted')).toHaveCount(1);
    // O destino que traz a leitura vem primeiro; o outro fica como “Outros destinos”.
    const destinations = page.locator('.link-card .link-destination');
    await expect(destinations.first()).toHaveClass(/is-match/);
    await expect(destinations.first()).toContainText('Marvel Team-Up #141–150');
    await expect(page.locator('.link-others-label')).toHaveText('Outros destinos deste conjunto');
    await expect(destinations.nth(1)).toHaveClass(/is-other/);
    await page.getByRole('button', { name: 'Voltar à leitura' }).click();
    await expect(page.locator('[data-explore-target="extra"]')).toContainText('Marvel Team-Up');
  });

  test('sem vínculo explícito não existe CTA por aproximação de numeração LGY', async ({
    page
  }) => {
    await openIssue(page, 1);
    await expect(page.locator('.ck-detail .ck-detail-body')).toHaveAttribute('data-detail-id', '1');
    await expect(page.locator('.ck-detail .reading-links-cta')).toHaveCount(0);
  });

  test('vários grupos selecionados aparecem juntos, com foco, sem dropdowns', async ({ page }) => {
    await page.goto('/#explorar/links?link=leitura-5&link=leitura-6');
    await expect(page.locator('.links-list .link-card')).toHaveCount(2);
    await expect(page.locator('.links-list .is-targeted')).toHaveCount(2);
    await expect(page.locator('.links-list .link-card').first()).toBeFocused();
    await expect(page.locator('.links-list summary, .links-list details')).toHaveCount(0);
    await page.getByRole('button', { name: 'Ver todos os links' }).click();
    await expect(page.locator('.links-list .link-card')).toHaveCount(34);
    await page.goBack();
    await expect(page.locator('.links-list .is-targeted')).toHaveCount(2);
  });

  test('busca, histórico, largura e teclado funcionam em desktop e mobile', async ({ page }) => {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await openIssue(page, 2);
      await page.locator('#hq-2 .ck-row-main').click();
      await page.locator('.ck-detail, .ck-sheet[open]').getByRole('button', { name: 'Onde ler esta edição' }).click();
      await expect(page.locator('.link-card.is-targeted')).toBeFocused();
      await expect(page.locator('.links-reading')).toBeVisible();
      await page.goBack();
      await expect(page.locator('#hq-2')).toBeVisible();
      await page.goto('/#explorar/links?lq=Marvel');
      await expect(page.getByRole('searchbox', { name: 'Buscar links' })).toHaveValue('Marvel');
      await page.getByRole('searchbox', { name: 'Buscar links' }).fill('Guerras Secretas');
      await expect(page.locator('.links-list .link-card')).toHaveCount(1);
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        .toBe(true);
    }
  });
});
