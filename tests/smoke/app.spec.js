import { expect, test } from '@playwright/test';

const TABS = ['Kolonie', 'Karte', 'Truppen', 'Forschung', 'Mehr'];
const MIN_TARGET = 40;

let errors;

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

async function expectGoodLayout(page) {
  const { smallTargets, overflow, clipped } = await page.evaluate((min) => {
    const stage = document.querySelector('.stage');
    return {
      smallTargets: [...document.querySelectorAll('button, a, input')]
        .map((el) => ({ text: el.textContent, rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width > 0 && (rect.height < min || rect.width < min))
        .map(({ text }) => text),
      overflow:
        document.documentElement.scrollWidth > innerWidth ||
        document.documentElement.scrollHeight > innerHeight ||
        stage.scrollHeight > stage.clientHeight,
      clipped: [...document.querySelectorAll('.resource, .tab')]
        .filter((el) => el.scrollWidth > el.clientWidth)
        .map((el) => el.textContent),
    };
  }, MIN_TARGET);
  expect(smallTargets).toEqual([]);
  expect(clipped).toEqual([]);
  expect(overflow).toBe(false);
}

test('jeder Tab öffnet und passt ohne Scrollen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('list', { name: 'Ressourcen' }).getByRole('listitem')).toHaveCount(7);
  for (const name of TABS) {
    const tab = page.getByRole('navigation').getByRole('button', { name });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { name })).toBeVisible();
    await expectGoodLayout(page);
  }
});

test('Neuigkeiten öffnen und schließen als Sheet', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Mehr' }).click();
  await page.getByRole('button', { name: 'Neuigkeiten' }).click();
  const sheet = page.getByRole('dialog', { name: 'Neuigkeiten' });
  await expect(sheet).toBeVisible();
  await expectGoodLayout(page);
  await page.mouse.click(5, 5);
  await expect(sheet).toBeHidden();
});

test('Test-Modus erscheint nur mit ?dev=1 und gibt Ressourcen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Test-Modus' })).toHaveCount(0);

  await page.goto('/?dev=1');
  await page.getByRole('button', { name: 'Test-Modus' }).click();
  const give = page.getByRole('button', { name: '+1000 je Ressource' });
  await give.click();
  await expect(page.getByTestId('res-food')).toHaveText('1k');
  await page.getByRole('button', { name: 'Ressourcen leeren' }).click();
  await expect(page.getByTestId('res-food')).toHaveText('0');

  // Breiteste Anzeige: "9,9k" bzw. "10k" darf die Leiste nicht sprengen.
  for (let i = 0; i < 9; i++) await give.click();
  await page.getByRole('button', { name: 'Schließen' }).click();
  await expectGoodLayout(page);
});
