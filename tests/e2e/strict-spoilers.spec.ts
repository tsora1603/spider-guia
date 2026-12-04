import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/config.js', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: "window.SUPABASE_URL='';window.SUPABASE_ANON_KEY='';window.LINKS_ENABLED=true;"
    })
  );
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' })
  );
  await page.addInitScript(() => {
    localStorage.setItem(
      'aranha-reading-preferences-v1',
      JSON.stringify({
        version: 1,
        onboardingComplete: true,
        depth: 'complete',
        focusQuery: '',
        readThrough: 0
      })
    );
  });
});

/** O nível de spoilers fica só em Configurações; volta para a tela anterior depois de trocar. */
async function setSpoilerLevel(page: Page, label: 'Nenhum' | 'Leve' | 'Tudo') {
  const back = page.url();
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('button', { name: 'Configurações', exact: true })
    .click();
  await page.getByRole('group', { name: 'Nível de spoilers' }).getByRole('radio', { name: label }).check();
  await page.goBack();
  await expect(page).toHaveURL(back);
}

for (const [index, title] of [
  [5, 'A morte de Gwen Stacy'],
  [6, 'Harry Osborn vira Duende Verde']
] as const) {
  test(`${title}: forte e oculto por padrão, inclusive em Leve`, async ({ page }) => {
    // Links antigos da Jornada abrem a edição do marco na Checklist.
    await page.goto(`/#explorar/jornada?marco=${index}`);
    await expect(page).toHaveURL(/#checklist\/hq\/\d+$/);
    const card = page.locator('.ck-detail .ck-detail-milestone');
    const heading = card.locator('.ck-detail-milestone-title');
    const hidden = heading.getByRole('button', { name: 'Revelar spoiler forte' });
    await expect(hidden).toBeVisible();
    await expect(heading.getByText(title, { exact: true })).toBeHidden();
    expect(await card.ariaSnapshot()).not.toContain(title);
    await setSpoilerLevel(page, 'Leve');
    await expect(hidden).toBeVisible();
    await expect(heading.getByText(title, { exact: true })).toBeHidden();
    await hidden.focus();
    await page.keyboard.press('Enter');
    await expect(heading.getByText(title, { exact: true })).toBeVisible();
    await setSpoilerLevel(page, 'Nenhum');
    await expect(hidden).toBeVisible();
    await setSpoilerLevel(page, 'Tudo');
    await expect(heading.getByText(title, { exact: true })).toBeVisible();
    await setSpoilerLevel(page, 'Nenhum');
    await page.reload();
    await expect(heading.getByText(title, { exact: true })).toBeHidden();
  });
}

test('busca encontra título protegido; revelar não aciona a navegação do resultado', async ({
  page
}) => {
  await page.goto('/#explorar/extras');
  await page.getByRole('searchbox', { name: 'Buscar em todo o guia' }).fill('Harry Osborn');
  const result = page
    .locator('.search-result-group')
    .filter({ has: page.getByRole('heading', { name: 'Marcos da Jornada', exact: true }) })
    .locator('.search-result')
    .first();
  await expect(result).toContainText('1974');
  expect(await result.ariaSnapshot()).not.toContain('vira Duende Verde');
  const url = page.url();
  await result.getByRole('button', { name: 'Revelar spoiler forte' }).click();
  await expect(page).toHaveURL(url);
  await expect(result.getByText('Harry Osborn vira Duende Verde')).toBeVisible();
  await result.click();
  await expect(
    page.locator('.ck-detail .ck-detail-milestone-title [data-spoiler-level="forte"]')
  ).toBeVisible();
});

test('título oficial com morte fica oculto em Extras, Links e referências', async ({ page }) => {
  await page.goto('/#explorar/extras');
  // Use the shared search to locate the curated card without relying on its position.
  await page.getByRole('searchbox', { name: 'Buscar em todo o guia' }).fill('Jean DeWolff');
  const results = page.locator('.explore-search-results');
  await expect(results.locator('[data-spoiler-level="forte"]').first()).toBeVisible();
  expect(await results.ariaSnapshot()).not.toContain('A Morte de Jean DeWolff');
  await page.goto('/#explorar/links');
  await page.getByRole('searchbox', { name: 'Buscar links' }).fill('Jean DeWolff');
  const card = page.locator('.link-card').first();
  await expect(card.locator('[data-spoiler-level="forte"]')).toBeVisible();
  await expect(card).not.toHaveAttribute('aria-label', /Morte de Jean/);
  await page.goto('/#ajuda/fontes?fonte=69');
  const source = page.locator('#fonte-69');
  const protectedTexts = source.getByRole('button', { name: 'Revelar spoiler forte' });
  // The source's description and its "Usada em" reference both contain the title.
  await expect(protectedTexts).toHaveCount(2);
  for (const text of await protectedTexts.all()) {
    await expect(text).toBeVisible();
    await expect(text.locator('[aria-hidden="true"]')).toBeHidden();
  }
  expect(await source.ariaSnapshot()).not.toContain('A Morte de Jean DeWolff');
});
