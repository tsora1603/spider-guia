import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('aranha-reading-preferences-v1')) {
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
    }
  });
});

const rowIds = (page: Page, scope = '.ck-phase') =>
  page
    .locator(scope)
    .first()
    .locator('.ck-row')
    .evaluateAll((rows) => rows.map((row) => Number(row.getAttribute('data-reading-id'))));
const detail = (page: Page) =>
  page.locator('.ck-detail .ck-detail-body, .ck-sheet[open] .ck-detail-body');

test('fases da Jornada preservam Amazing Fantasy e o Annual entre as edições', async ({ page }) => {
  await page.goto('/#checklist');
  const first = page.locator('.ck-phase').first();
  await expect(first.getByRole('heading', { name: 'Lee e Ditko' })).toBeVisible();
  await expect(first).toContainText('#1–#38');
  const ids = await rowIds(page);
  expect(ids.slice(0, 17)).toEqual(Array.from({ length: 17 }, (_, index) => index + 1));
  // O Annual #1 fica entre a #16 (id 17) e a #17 (id 18), sem reordenar a sequência.
  expect(ids.indexOf(1227)).toBe(ids.indexOf(17) + 1);
  expect(ids.indexOf(18)).toBe(ids.indexOf(1227) + 1);
  await page.locator('#hq-1 .ck-row-main').click();
  await expect(detail(page)).toHaveAttribute('data-detail-id', '1');
  await expect(detail(page).getByRole('link', { name: /Mais informações/ })).toBeVisible();
  await expect(page.locator('#hq-1')).toHaveClass(/is-selected/);
});

test('a ficha oferece “Onde ler” e o retorno devolve a mesma edição', async ({ page }) => {
  await page.goto('/#checklist/hq/2');
  const row = page.locator('#hq-2');
  await expect(row).toBeFocused();
  const where = detail(page).getByRole('button', { name: 'Onde ler esta edição' });
  // Ação secundária: contorno neutro, sem disputar cor com “Marcar como lida”.
  await expect(where).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await where.click();
  await expect(page).toHaveURL(/#explorar\/links\?link=spider-man-1963/);
  await expect(page.locator('.link-card.is-targeted')).toBeFocused();
  await page.getByRole('button', { name: 'Voltar à leitura' }).click();
  await expect(row).toBeFocused();
  await expect(row).toHaveClass(/is-selected/);
  await row.getByRole('button', { name: /Marcar como lida/ }).click();
  await detail(page).getByRole('button', { name: 'Onde ler esta edição' }).click();
  await expect(page).toHaveURL(/link=spider-man-1963/);
  await page.goBack();
  await expect(page.locator('#hq-2')).toHaveAttribute('data-progress-status', 'Sim');
  await expect(page.locator('#hq-2')).toBeFocused();
});

test('busca e filtro mantêm a divisão por fases e acompanham a marcação', async ({ page }) => {
  await page.goto('/#checklist');
  await page
    .getByRole('searchbox', { name: 'Buscar na Checklist' })
    .fill('The Amazing Spider-Man (1963)');
  await expect(
    page.locator('.ck-phase').first().getByRole('heading', { name: 'Lee e Ditko' })
  ).toBeVisible();
  await expect(page.locator('#hq-1227')).toHaveCount(0);
  await page
    .locator('#hq-2')
    .getByRole('button', { name: /Marcar como lida/ })
    .click();
  await page
    .getByRole('group', { name: 'Mostrar leituras' })
    .getByRole('button', { name: 'Por ler' })
    .click();
  await expect(page.locator('#hq-2')).toHaveCount(0);
  await expect(page.locator('#hq-3')).toBeVisible();
  await expect(page.locator('.ck-phase').first()).toContainText('1/');
});

test('link profundo monta só a fase distante e seleciona a edição', async ({ page }) => {
  await page.goto('/#checklist/hq/1100');
  const row = page.locator('#hq-1100');
  await expect(row).toBeFocused();
  await expect(row).toHaveClass(/is-selected/);
  await expect(detail(page)).toHaveAttribute('data-detail-id', '1100');
  // As fases longe da tela continuam como espaço reservado (lista leve).
  await expect(page.locator('.ck-phase').first().locator('.ck-row')).toHaveCount(0);
  await expect(page.locator('svg.ck-rows-placeholder').first()).toBeAttached();
  const phaseIndex = await page
    .locator('.ck-phase')
    .filter({ has: row })
    .getAttribute('data-phase-index');
  await expect(page.getByRole('combobox', { name: 'Ir para a fase' })).toHaveValue(phaseIndex!);
});

test('teclado: J/K percorrem as linhas, a ficha acompanha e Shift+clique abre o lote', async ({
  page
}) => {
  await page.goto('/#checklist/hq/2');
  await expect(page.locator('#hq-2')).toBeFocused();
  await page.keyboard.press('j');
  await expect(page.locator('#hq-3')).toBeFocused();
  await expect(detail(page)).toHaveAttribute('data-detail-id', '3');
  await page.keyboard.press('k');
  await expect(page.locator('#hq-2')).toBeFocused();
  await expect(detail(page)).toHaveAttribute('data-detail-id', '2');
  await page.keyboard.press('m');
  await expect(page.locator('#hq-2')).toHaveAttribute('data-progress-status', 'Sim');
  await page
    .locator('#hq-6')
    .getByRole('button', { name: /Marcar como lida/ })
    .click({ modifiers: ['Shift'] });
  const bulk = page.getByRole('dialog', { name: 'Editar em lote' });
  await expect(bulk).toBeVisible();
  await expect(bulk).toContainText('Amazing Fantasy #15');
  await bulk.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.locator('#hq-6')).toHaveAttribute('data-progress-status', 'Não');
});

test('índice de fases no desktop largo leva à fase e marca a posição', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#checklist');
  const index = page.getByRole('navigation', { name: 'Fases da jornada' });
  await expect(index).toBeVisible();
  await index.getByRole('button', { name: /^Straczynski/ }).click();
  const heading = page.getByRole('heading', { name: 'Straczynski' });
  await expect(heading).toBeFocused();
  await expect(
    page.locator('.ck-phase').filter({ has: heading }).locator('.ck-row').first()
  ).toBeVisible();
  await expect(index.getByRole('button', { name: /^Straczynski/ })).toHaveAttribute(
    'aria-current',
    'location'
  );
});

test('linhas, caixa e folha inferior cabem no celular', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/#checklist');
  const row = page.locator('#hq-2');
  const check = row.getByRole('button', { name: /Marcar como lida/ });
  for (const target of [check, row.locator('.ck-row-main')]) {
    const bounds = (await target.boundingBox())!;
    expect(bounds.height).toBeGreaterThanOrEqual(44);
    expect(bounds.width).toBeGreaterThanOrEqual(44);
  }
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
  await row.locator('.ck-row-main').click();
  const sheet = page.getByRole('dialog', { name: /The Amazing Spider-Man \(1963\) #1/ });
  await expect(sheet).toBeVisible();
  const where = sheet.getByRole('button', { name: 'Onde ler esta edição' });
  expect((await where.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await sheet.getByRole('button', { name: 'Fechar detalhes' }).click();
  await expect(sheet).toBeHidden();
  await expect(row.locator('.ck-row-main')).toBeFocused();
  await page.goto('/#checklist/hq/707');
  await expect(page.locator('#hq-707')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
});

for (const theme of ['dark', 'light']) {
  test(`seleção e filtro usam os tokens do tema ${theme}`, async ({ page }) => {
    await page.addInitScript(
      (theme) =>
        localStorage.setItem(
          'aranha-design-preferences-v1',
          JSON.stringify({
            version: 1,
            theme,
            fontScale: 'normal',
            focusMode: false
          })
        ),
      theme
    );
    await page.goto('/#checklist/hq/2');
    const row = page.locator('#hq-2');
    await expect(row).toHaveClass(/is-selected/);
    const toRgb = (variable: string) =>
      row.evaluate((element, name) => {
        const probe = document.createElement('span');
        probe.style.color = getComputedStyle(element).getPropertyValue(name).trim();
        element.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      }, variable);
    await expect(row).toHaveCSS('background-color', await toRgb('--surface-reading-selected'));
    const pressed = page
      .getByRole('group', { name: 'Mostrar leituras' })
      .getByRole('button', { name: 'Todas' });
    await expect(pressed).toHaveCSS('background-color', await toRgb('--text'));
    await expect(page.locator('.ck-detail')).toHaveCSS(
      'background-color',
      await toRgb('--surface-1')
    );
  });
}

test('a flag de Links oculta “Onde ler” na ficha', async ({ page }) => {
  await page.route('**/config.js', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: 'window.LINKS_ENABLED = false;' })
  );
  await page.goto('/#checklist/hq/2');
  await expect(page.locator('#hq-2')).toBeVisible();
  await expect(detail(page)).toBeVisible();
  await expect(page.locator('.reading-links-cta')).toHaveCount(0);
});

test('“Sobre esta fase” traz criadores, marcos e leva à edição do marco', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#checklist');
  const phase = page.locator('.ck-phase').first();
  const about = phase.locator('.ck-phase-details');
  await expect(about.locator('summary')).toContainText(/Sobre esta fase · \d+ marcos?/);
  await about.locator('summary').click();
  await expect(about).toContainText('Stan Lee e Steve Ditko');
  const milestones = about.getByRole('list', { name: 'Marcos da fase Lee e Ditko' });
  // Amazing Fantasy #15 não tem número histórico, mas é marco desta fase.
  await expect(milestones.locator('.ck-milestone').first()).toContainText('Amazing Fantasy #15');
  await milestones
    .locator('.ck-milestone')
    .filter({ hasText: 'O Mestre Planejador' })
    .getByRole('button', { name: 'Ir à edição' })
    .click();
  await expect(page).toHaveURL(/#checklist\/hq\/32$/);
  await expect(detail(page).locator('.ck-detail-milestone')).toContainText('O Mestre Planejador');
});

test('a fase da Saga do Clone aponta para o guia brasileiro', async ({ page }) => {
  await page.goto('/#checklist/hq/1302');
  const callout = page.locator('.ck-phase-callout');
  await expect(callout).toHaveCount(1);
  await expect(callout).toContainText('#394–#418');
  await callout.getByRole('link', { name: 'Guia da Saga do Clone' }).click();
  await expect(page).toHaveURL(/#explorar\/clone$/);
  await expect(
    page.getByRole('heading', { name: 'Guia brasileiro da Saga do Clone' })
  ).toBeVisible();
});

test('Explorar tem só Extras e Saga do Clone; Jornada e Links seguem por outros caminhos', async ({
  page
}) => {
  await page.goto('/#explorar');
  await expect(page).toHaveURL(/#explorar\/extras$/);
  const tabs = page.locator('.explore-sections button');
  await expect(tabs).toHaveText(['Extras', 'Saga do Clone']);
  await expect(page.locator('.extras-list .pill.go').first()).toHaveCSS(
    'color',
    await page.evaluate(() => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--success-text)';
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    })
  );
  await page.goto('/#explorar/jornada');
  await expect(page).toHaveURL(/#checklist$/);
  await page.goto('/#explorar/links');
  await expect(page.locator('.links-list')).toBeVisible();
  await expect(page.locator('.explore-sections [aria-pressed="true"]')).toHaveCount(0);
});
