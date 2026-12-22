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

/** Tippt auf dem Handy, klickt am PC mitten auf eine Kachel des Rasters. */
async function tapTile(page, { hasTouch }, x, y) {
  const canvas = page.getByTestId('base-canvas');
  const box = await canvas.boundingBox();
  const position = { x: ((x + 0.5) * box.width) / 12, y: ((y + 0.5) * box.height) / 16 };
  await (hasTouch ? canvas.tap({ position }) : canvas.click({ position }));
}

test('Raster passt ganz auf den Bildschirm', async ({ page }) => {
  await page.goto('/');
  const box = await page.getByTestId('base-canvas').boundingBox();
  const stage = await page.locator('.stage').boundingBox();
  expect(box.width / box.height).toBeCloseTo(12 / 16, 2);
  expect(box.width / 12).toBeGreaterThanOrEqual(20);
  expect(box.y).toBeGreaterThanOrEqual(stage.y);
  expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height);
  await expectGoodLayout(page);
});

test('Bauen mit 2 Tipps, Spielstand überlebt Neuladen', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  // (3, 6) liegt in der freien Zone neben dem Kommandokern.
  await tapTile(page, testInfo.project.use, 3, 6);
  const sheet = page.getByRole('dialog', { name: 'Boden' });
  await expect(sheet).toBeVisible();
  await expectGoodLayout(page);
  expect(await sheet.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  await sheet.getByRole('button', { name: /Wohnturm/ }).click();
  await expect(sheet).toBeHidden();
  const crew = page.getByTestId('crew');
  await expect(crew).toHaveText(/Wohnturm: noch 0:/);

  await page.reload();
  await expect(crew).toHaveText(/Wohnturm: noch 0:/);

  await page.getByRole('button', { name: 'Test-Modus' }).click();
  await page.getByRole('button', { name: 'Bau sofort fertig' }).click();
  await page.getByRole('button', { name: 'Schließen' }).click();
  await expect(crew).toHaveText('Bautrupp frei: Kachel antippen');

  await tapTile(page, testInfo.project.use, 3, 6);
  const details = page.getByRole('dialog', { name: 'Wohnturm' });
  await expect(details).toContainText('Stufe 1');
  await expect(details.getByRole('button', { name: /Auf Stufe 2/ })).toBeDisabled();
  await expectGoodLayout(page);
});

test('Kommandokern ausbauen und abbrechen', async ({ page }, testInfo) => {
  await page.goto('/');
  await tapTile(page, testInfo.project.use, 5, 7);
  const sheet = page.getByRole('dialog', { name: 'Kommandokern' });
  await sheet.getByRole('button', { name: /Auf Stufe 2/ }).click();
  await page.getByTestId('crew').click();
  await sheet.getByRole('button', { name: 'Ausbau abbrechen' }).click();
  await expect(page.getByTestId('crew')).toBeDisabled();
});
