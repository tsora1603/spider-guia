import { expect, test, type Page } from '@playwright/test';

async function seed(page: Page, progress: Record<string, string> = { 2: 'Sim', 3: 'Pulei' }) {
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', route => route.fulfill({ status: 204, body: '' }));
  await page.addInitScript(data => {
    localStorage.setItem('aranha-reading-preferences-v1', JSON.stringify({ version: 1, onboardingComplete: true, depth: 'essential', focusQuery: '', readThrough: 0 }));
    localStorage.setItem('aranha-progress-v1', JSON.stringify(data));
  }, progress);
}

for (const width of [320, 360, 390, 768, 1024, 1440]) {
  test(`Etapa 6 · Ajuda e Configurações não extrapolam ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await seed(page);
    for (const path of ['#ajuda', '#ajuda/glossario', '#ajuda/fontes', '#ajuda/metodologia', '#configuracoes']) {
      await page.goto(`/${path}`);
      await expect(page.locator('#app')).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });
}

test('Etapa 6 · fontes agrupadas e busca restaurada na URL sem mudar links editoriais', async ({ page }) => {
  await seed(page);
  await page.goto('/#ajuda/fontes');
  const search = page.getByRole('searchbox', { name: 'Buscar fonte' });
  await search.fill('Wikipédia');
  await expect(page).toHaveURL(/#ajuda\/fontes\?q=/);
  await page.reload();
  await expect(search).toHaveValue('Wikipédia');
  await expect(page.locator('.source-site-list .source-site-group').first()).toBeVisible();
  await page.getByRole('button', { name: 'Limpar busca' }).click();
  await expect(search).toHaveValue('');
  await expect(page).toHaveURL(/#ajuda\/fontes$/);
  const first = page.locator('.source-site-group:has(a.source-link)').first();
  if (!(await first.evaluate(node => (node as HTMLDetailsElement).open))) await first.locator('summary').first().click();
  const row = first.locator('.source-row:has(a.source-link)').first();
  if (!(await row.evaluate(node => (node as HTMLDetailsElement).open))) await row.locator('summary').first().click();
  // O ícone externo é um SVG Lucide decorativo (aria-hidden), não parte do nome acessível.
  // Valide o destino real e o texto do link sem depender de caracteres desenhados pelo ícone.
  const sourceLink = row.locator('a.source-link');
  await expect(sourceLink).toBeVisible();
  await expect(sourceLink).toHaveAccessibleName('Abrir fonte');
  await expect(sourceLink).toHaveAttribute('href', /^https?:\/\//);
});

test('Etapa 6 · permalink de fonte abre grupo e foco no item', async ({ page }) => {
  await seed(page);
  await page.goto('/#ajuda/fontes?fonte=0');
  await expect(page.locator('#fonte-0')).toBeVisible();
  await expect(page.locator('#fonte-0')).toHaveAttribute('open', '');
  await expect(page.locator('#fonte-0')).toHaveClass(/is-targeted/);
  await expect(page.locator('#fonte-0').locator('summary').first()).toBeFocused();
});

test('Etapa 6 · links individuais de glossário e metodologia e buscas', async ({ page }) => {
  await seed(page);
  await page.goto('/#ajuda');
  await page.getByRole('link', { name: /^Ver os \d+ termos$/ }).click();
  await expect(page).toHaveURL(/#ajuda\/glossario$/);
  await expect(page.getByRole('heading', { name: 'Termos de HQ' })).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Buscar termo' });
  await search.fill('zzz-termo-inexistente');
  await expect(page.getByText('Nenhum termo encontrado')).toBeVisible();
  await page.getByRole('button', { name: 'Limpar busca' }).click();
  // O glossário mostra as definições sem exigir um clique por termo.
  await expect(page.locator('.help-term dd').first()).toBeVisible();
  await page.goto('/#ajuda/glossario?termo=0');
  await expect(page.locator('#glossario-0')).toHaveClass(/is-targeted/);
  await expect(page.locator('#glossario-0')).toBeFocused();
  await page.goto('/#ajuda/metodologia?bloco=0');
  await expect(page.locator('#metodologia-0')).toHaveClass(/is-targeted/);
  await expect(page.getByRole('heading', { name: 'Novidades' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Seções de Ajuda' }).getByRole('link', { name: 'Ajuda' }).click();
  await expect(page).toHaveURL(/#ajuda$/);
});

test('Etapa 6 · busca da Ajuda mistura uso, termos e método e fica na URL', async ({ page }) => {
  await seed(page);
  await page.goto('/#ajuda');
  const search = page.getByRole('searchbox', { name: 'Buscar na Ajuda' });
  await page.getByRole('button', { name: 'LGY', exact: true }).click();
  await expect(search).toHaveValue('LGY');
  const results = page.locator('.help-result');
  await expect(results.filter({ hasText: 'Termo' }).first()).toContainText('LGY');
  await expect(page).toHaveURL(/#ajuda\?q=LGY$/);
  await page.reload();
  await expect(search).toHaveValue('LGY');
  await search.fill('aparelho');
  await expect(results.filter({ hasText: 'Uso' }).first()).toContainText('outro aparelho');
  await search.fill('zzz-nada');
  await expect(page.getByText(/Nada na Ajuda com/)).toBeVisible();
  await page.getByRole('button', { name: 'Limpar busca' }).click();
  await expect(search).toHaveValue('');
  await expect(page).toHaveURL(/#ajuda$/);
  await expect(page.getByRole('heading', { name: 'Usar o guia' })).toBeVisible();
  await page.getByText('Onde leio uma edição?').click();
  await expect(page.getByText(/Onde ler esta edição/)).toBeVisible();
});

test('Etapa 6 · onboarding visível e preserva progresso, sem duplicar Já li até', async ({ page }) => {
  await seed(page);
  await page.goto('/#configuracoes');
  for (const title of ['O que entra na leitura', 'Spoilers nas descrições', 'Aparência', 'Seus dados', 'Configuração guiada', 'Cópia do progresso', 'Começar do zero']) {
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  }
  await expect(page.locator('#account-read-through')).toHaveCount(0);
  await expect(page.locator('#reset-section-title')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Baixar cópia' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Restaurar cópia' })).toBeVisible();
  await page.getByRole('button', { name: 'Refazer configuração guiada' }).click();
  await expect(page.locator('.onboarding-dialog')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('aranha-progress-v1') || '{}'))).toMatchObject({ 2: 'Sim', 3: 'Pulei' });
});

test('Etapa 6 · reset mantém o padrão local e bloqueia nuvem não verificada', async ({ page }) => {
  await seed(page);
  await page.goto('/#configuracoes');
  await page.getByRole('button', { name: 'Resetar todos os dados' }).click();
  const dialog = page.locator('.account-reset-card .device-reset-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('radio', { name: /Resetar somente este dispositivo/ })).toBeChecked();
  await expect(dialog.getByRole('radio', { name: 'Resetar dispositivo e nuvem' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Exportar backup JSON' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('aranha-progress-v1') || '{}'))).toMatchObject({ 2: 'Sim', 3: 'Pulei' });
});

test('Etapa 6 · plano vale na hora, pode ser desfeito e a prévia acompanha', async ({ page }) => {
  await seed(page);
  await page.goto('/#configuracoes');
  const preview = page.locator('.settings-preview');
  await expect(preview).toContainText('Essenciais');
  await expect(page.getByRole('button', { name: /Salvar plano/ })).toHaveCount(0);
  await page.getByRole('radio', { name: /Completo/ }).check();
  await expect(preview).toContainText('Completo');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('aranha-reading-preferences-v1') || '{}').depth)).toBe('complete');
  await page.locator('#toasts').getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByRole('radio', { name: /Essenciais/ })).toBeChecked();
  await expect(preview).toContainText('Essenciais');

  await page.getByRole('radio', { name: /Um arco ou filme/ }).check();
  await page.getByLabel('Qual arco, personagem ou filme?').fill('Venom');
  await expect(preview).toContainText('Foco: Venom');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('aranha-reading-preferences-v1') || '{}'))).toMatchObject({ depth: 'focus', focusQuery: 'Venom' });

  await page.getByRole('group', { name: 'Nível de spoilers' }).getByRole('radio', { name: 'Tudo' }).check();
  await expect(preview).toContainText('todos os spoilers');
  await expect(page.locator('.side select')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('aranha-spoiler-level-v1'))).toContain('tudo');
  await page.getByRole('checkbox', { name: /Modo foco/ }).check();
  await expect(preview.locator('.settings-preview-focus')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('aranha-progress-v1') || '{}'))).toMatchObject({ 2: 'Sim', 3: 'Pulei' });
});
