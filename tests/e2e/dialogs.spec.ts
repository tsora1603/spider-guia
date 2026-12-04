import { expect, test, type Page } from '@playwright/test';

async function seed(page: Page, progress: Record<string, string> = {}) {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' })
  );
  await page.addInitScript((progress) => {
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
    localStorage.setItem('aranha-progress-v1', JSON.stringify(progress));
  }, progress);
}

const storedProgress = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('aranha-progress-v1') || '{}'));

test('confirmação foca Cancelar, fecha com Esc ou fundo e devolve o foco sem alterar nada', async ({
  page
}) => {
  await seed(page);
  await page.goto('/#hoje');
  await page.getByRole('button', { name: 'Tudo até ela' }).click();
  const trigger = page.locator('.home-tile[data-number="5"]');
  const dialog = page.getByRole('dialog', { name: 'Marcar leituras como lidas?' });

  await trigger.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(4, 4);
  await expect(dialog).toBeHidden();
  expect(await storedProgress(page)).toEqual({});
});

test('pular essencial: Voltar recebe o foco, Esc cancela e Pular mesmo assim salva', async ({
  page
}) => {
  await seed(page);
  await page.goto('/#hq/2');
  await expect(page.locator('#hq-2')).toHaveClass(/is-selected/);
  const skip = page.locator('.ck-detail').getByRole('button', { name: 'Pular', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Pular uma leitura essencial?' });

  await skip.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('#skiploc')).toContainText('Checklist');
  await expect(dialog.getByRole('button', { name: 'Voltar' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(skip).toBeFocused();
  expect((await storedProgress(page))['2']).toBeUndefined();

  await skip.click();
  await dialog.getByRole('button', { name: 'Pular mesmo assim' }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(async () => (await storedProgress(page))['2']).toBe('Pulei');
});
