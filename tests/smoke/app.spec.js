import { expect, test } from '@playwright/test';
import { raidingAurora } from './states.js';
import { dev as step, go, parts, TEST_LIST } from '../../src/testList.js';
import oldSave from '../unit/fixtures/save-0.6.0.json' with { type: 'json' };

const TABS = ['Karte', 'Ring', 'Truppen', 'Forschung', 'Mehr'];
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

/** Schaut die Karte auf den Außenposten? Am Rand der Welt hält sie vor seiner Mitte an. */
const atPost = async (page, post) => {
  const camera = await page.evaluate(() => window.__karte.camera());
  const { width } = await page.getByTestId('world-map').boundingBox();
  const half = Math.min(33, width / 2 / camera.tile);
  const x = Math.min(65 - half, Math.max(half - 1, post.x + 4));
  const down = Math.abs(camera.y - post.y - 4) % 600;
  return Math.abs(camera.x - x) < 2 && Math.min(down, 600 - down) < 2;
};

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
  // Sechs, und acht, sobald nach dem ersten Takt eine Fundstelle in Sicht ist.
  const resources = page.getByRole('list', { name: 'Ressourcen' }).getByRole('listitem');
  await expect(resources.first()).toBeVisible();
  expect([6, 8]).toContain(await resources.count());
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
  await expect(page.getByTestId('res-food')).toHaveText('1,1k');
  await page.getByRole('button', { name: 'Ressourcen leeren' }).click();
  await expect(page.getByTestId('res-food')).toHaveText('0');

  // Breiteste Anzeige: "9,9k" bzw. "10k" darf die Leiste nicht sprengen.
  for (let i = 0; i < 9; i++) await give.click();
  await page.getByRole('button', { name: 'Schließen' }).click();
  await expectGoodLayout(page);
});

const mapCanvas = (page) => page.getByTestId('world-map');
const camera = (page) => page.evaluate(() => window.__karte.camera());

/** Tippt auf dem Handy, klickt am PC auf einen Bildschirmpunkt. */
async function press(page, { hasTouch }, { x, y }) {
  await (hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
}

/** Kachel des eigenen Baufelds antippen. */
async function tapTile(page, use, x, y) {
  await page.waitForFunction(() => window.__karte);
  await press(page, use, await page.evaluate(([tx, ty]) => window.__karte.screenOf(tx, ty), [x, y]));
}

/** Wischt in der Kartenmitte um (dx, dy) und hält vor dem Loslassen an (kein Nachlauf). */
async function swipe(page, dx, dy) {
  const box = await mapCanvas(page).boundingBox();
  const x = box.x + box.width / 2 - dx / 2;
  const y = box.y + box.height / 2 - dy / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
  await page.waitForTimeout(100);
  await page.mouse.up();
}

test('Beim Start ist das Baufeld in voller Breite zu sehen', async ({ page }) => {
  await page.goto('/?dev=1');
  await page.waitForFunction(() => window.__karte);
  const box = await mapCanvas(page).boundingBox();
  const [first, last] = await page.evaluate(() => [window.__karte.screenOf(0, 0), window.__karte.screenOf(11, 15)]);
  const { tile } = await camera(page);
  expect(tile).toBeGreaterThanOrEqual(24);
  expect(first.x - tile / 2).toBeGreaterThanOrEqual(box.x);
  expect(last.x + tile / 2).toBeLessThanOrEqual(box.x + box.width);
  await expectGoodLayout(page);
});

test('Bauen mit 2 Tipps, Spielstand überlebt Neuladen', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  // (3, 6) liegt in der freien Zone neben dem Kommandokern.
  await tapTile(page, testInfo.project.use, 3, 6);
  const sheet = page.getByRole('dialog', { name: 'Bauen auf Boden' });
  await expect(sheet).toBeVisible();
  await expectGoodLayout(page);
  expect(await sheet.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  await sheet.getByRole('button', { name: /Wohnturm/ }).click();
  await expect(sheet).toBeHidden();
  const crew = page.getByTestId('main-action');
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
  await page.goto('/?dev=1');
  await tapTile(page, testInfo.project.use, 5, 7);
  const sheet = page.getByRole('dialog', { name: 'Kommandokern' });
  await sheet.getByRole('button', { name: /Auf Stufe 2/ }).click();
  await page.getByTestId('main-action').click();
  await sheet.getByRole('button', { name: 'Ausbau abbrechen' }).click();
  await expect(page.getByTestId('main-action')).toBeDisabled();
});

test('Wischen öffnet kein Sheet, einmal um den Ring führt zurück, Meine Basis auch', async ({ page }) => {
  await page.goto('/?dev=1');
  await page.waitForFunction(() => window.__karte);
  const start = await camera(page);
  await swipe(page, 0, -200);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await camera(page)).y).toBeCloseTo(start.y + 200 / start.tile, 0);

  // Mit den Pfeiltasten (64 px je Schritt) genau einmal herum: 600 Kacheln.
  await page.getByRole('button', { name: 'Meine Basis' }).click();
  await mapCanvas(page).focus();
  const steps = Math.round((600 * start.tile) / 64);
  for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowDown');
  const around = await camera(page);
  const off = (((around.y - start.y) % 600) + 600) % 600;
  expect(Math.min(off, 600 - off)).toBeLessThan(64 / start.tile);

  await page.getByRole('button', { name: 'Meine Basis' }).click();
  expect(await camera(page)).toEqual(start);
});

/** Tippt ein Ziel mit Abstand zu Rand, Test-Chip, Knöpfen und einer Sonde an. */
async function tapSite(page, use) {
  const box = await mapCanvas(page).boundingBox();
  const sites = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('frontline-helion-save'));
    const probes = (save?.probes ?? []).map((p) => window.__karte.probeOnScreen(p.id)).filter(Boolean);
    return window.__karte.sites().filter((s) => probes.every((p) => Math.hypot(p.x - s.x, p.y - s.y) > 45));
  });
  const site = sites.find(
    (s) => s.x > box.x + 30 && s.x < box.x + box.width - 90 && s.y > box.y + 70 && s.y < box.y + box.height - 30,
  );
  await press(page, use, site);
}

test('Ziel antippen öffnet sein Sheet', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  await page.waitForFunction(() => window.__karte);
  await dev(page, 'Alles aufdecken');
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Verkleinern' }).click();
  await tapSite(page, testInfo.project.use);
  const sheet = page.getByRole('dialog');
  await expect(sheet).toContainText('Reisezeit');
  await expectGoodLayout(page);
});

test('Tipp im Ring-Tab springt auf der Karte dorthin', async ({ page }) => {
  await page.goto('/?dev=1');
  await page.waitForFunction(() => window.__karte);
  const start = await camera(page);
  await page.getByRole('navigation').getByRole('button', { name: 'Ring' }).click();
  const ring = page.getByTestId('ring-map');
  const box = await ring.boundingBox();
  // Oben im Ring liegt die der Basis gegenüberliegende Seite.
  const outer = Math.min(box.width, box.height) / 2 - 10;
  await ring.click({ position: { x: box.width / 2, y: box.height / 2 - outer * 0.8 } });
  await expect(mapCanvas(page)).toBeVisible();
  await page.waitForFunction(() => window.__karte);
  const there = await camera(page);
  expect(there.tile).toBe(12);
  expect(Math.abs(Math.abs(there.y - start.y) - 300)).toBeLessThan(10);
});

test('zwei Finger zoomen, ohne ein Sheet zu öffnen', async ({ page }, testInfo) => {
  test.skip(!testInfo.project.use.hasTouch, 'nur mit Touch');
  await page.goto('/?dev=1');
  await page.waitForFunction(() => window.__karte);
  const start = await camera(page);
  const box = await mapCanvas(page).boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const session = await page.context().newCDPSession(page);
  const touch = (type, spread) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd'
          ? []
          : [
              { x: cx - spread, y: cy, id: 1 },
              { x: cx + spread, y: cy, id: 2 },
            ],
    });
  await touch('touchStart', 120);
  for (const spread of [100, 80, 60]) await touch('touchMove', spread);
  await touch('touchEnd');
  await expect.poll(async () => (await camera(page)).tile).toBeLessThan(start.tile * 0.7);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('KI-Basis antippen zeigt Gebäude und Bauauftrag und springt hin', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  await page.waitForFunction(() => window.__karte);
  await dev(page, 'Alles aufdecken');
  const at = await page.evaluate(() => window.__karte.showAi(8));
  await press(page, testInfo.project.use, at);
  const sheet = page.getByRole('dialog', { name: 'KI-Basis' });
  // Außer Sicht steht nur der Stand von damals da, ohne Countdown.
  await expect(sheet).toContainText('Zuletzt gesehen vor');
  await expectGoodLayout(page);
  await sheet.getByRole('button', { name: 'Schließen' }).click();
  await dev(page, 'Alles in Sicht');
  await press(page, testInfo.project.use, at);
  await expect(sheet).toContainText('Baut gerade');
  await expect(sheet).toContainText(/(Kommando|Schwarm|Schatten|Sturm)kern Stufe/);
  await expectGoodLayout(page);
  expect(await sheet.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  await sheet.getByRole('button', { name: 'Auf der Karte ansehen' }).click();
  await expect(sheet).toBeHidden();
  await expect.poll(async () => (await camera(page))?.tile).toBeGreaterThan(20);
});

test('Boss antippen zeigt, was er tut, und außer Sicht, wo man ihn zuletzt sah', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  await page.waitForFunction(() => window.__karte);
  await dev(page, 'Zum nächsten Boss');
  // Der Sprung stellt ihn in die Bildmitte, die Karte rückt nur am Rand der Welt nach.
  const tap = async () => {
    const at = await page.evaluate(() => {
      const size = [window.innerWidth / 2, window.innerHeight / 2];
      const far = ({ screen }) => Math.hypot(screen.x - size[0], screen.y - size[1]);
      return window.__karte.bosses().reduce((a, b) => (far(b) < far(a) ? b : a)).screen;
    });
    await press(page, testInfo.project.use, at);
  };
  const sheet = page.getByRole('dialog', { name: 'Boss' });
  await tap();
  await expect(sheet).toContainText(/Er (schläft|ist unterwegs)/);
  await expectGoodLayout(page);
  await sheet.getByRole('button', { name: 'Schließen' }).click();
  await dev(page, 'Alles in Sicht');
  await tap();
  await expect(sheet).toContainText('zuletzt gesehen vor');
  await sheet.getByRole('button', { name: 'Schließen' }).click();
  // Geweckt läuft er, und die Sonde steht in seiner Reichweite.
  await dev(page, 'Boss wecken');
  await tap();
  await expect(sheet).toContainText('Er ist unterwegs');
  await sheet.getByRole('button', { name: 'Schließen' }).click();
  await dev(page, 'Sonde zum Boss');
  await expect.poll(() => page.evaluate(() => window.__karte.bosses().some((b) => b.live && !b.resting))).toBe(true);
});

const figureFrames = (page) => page.evaluate(() => window.__figuren.frames());

/** Läuft die Schleife gerade? Zählt Bilder über eine halbe Sekunde. */
async function framesPassing(page) {
  const before = await figureFrames(page);
  await page.waitForTimeout(500);
  return (await figureFrames(page)) - before;
}

test('Figuren laufen, stehen bei offenem Sheet und lassen Tipps durch', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  await page.waitForFunction(() => window.__karte && window.__figuren);
  expect(await framesPassing(page)).toBeGreaterThan(2);
  // Der Tipp geht durch die Figuren-Ebene auf den Kommandokern.
  await expect(page.getByTestId('figures')).toHaveCSS('pointer-events', 'none');
  await tapTile(page, testInfo.project.use, 5, 7);
  await expect(page.getByRole('dialog', { name: 'Kommandokern' })).toBeVisible();
  expect(await framesPassing(page)).toBe(0);
});

test('Figuren lassen sich unter Mehr ausschalten und bleiben aus', async ({ page }) => {
  await page.goto('/?dev=1');
  await expect(page.getByTestId('figures')).toBeVisible();
  await page.getByRole('navigation').getByRole('button', { name: 'Mehr' }).click();
  await page.getByRole('button', { name: 'Figuren: an' }).click();
  await expectGoodLayout(page);
  await page.reload();
  await page.waitForFunction(() => window.__karte);
  await expect(page.getByTestId('figures')).toHaveCount(0);
});

test('Test-Modus: Fraktion, 100 Figuren, einfrieren und Kampf vorführen', async ({ page }) => {
  await page.goto('/?dev=1');
  await page.waitForFunction(() => window.__figuren);
  const open = async (name) => {
    await page.getByRole('button', { name: 'Test-Modus' }).click();
    await page.getByRole('dialog').getByRole('button', { name, exact: true }).click();
  };
  const close = () => page.getByRole('button', { name: 'Schließen' }).click();
  await open('Kael');
  await expectGoodLayout(page);
  await page.getByRole('dialog').getByRole('button', { name: '100 Figuren' }).click();
  await close();
  expect(await page.evaluate(() => window.__figuren.count())).toBe(100);
  await open('Figuren einfrieren');
  await close();
  expect(await framesPassing(page)).toBe(0);
  await open('Figuren weiterlaufen');
  await close();
  await open('Alter Boden');
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Alter Boden' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('dialog').getByRole('button', { name: 'Alter Boden' }).click();
  await close();
  await open('Kampf vorführen');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await framesPassing(page)).toBeGreaterThan(2);
});

test('Der eigene Bautrupp ist nach wenigen Sekunden an der Baustelle', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  await page.waitForFunction(() => window.__karte && window.__figuren);
  await tapTile(page, testInfo.project.use, 3, 6);
  await page.getByRole('dialog').getByRole('button', { name: /Wohnturm/ }).click();
  await expect.poll(() => page.evaluate(() => window.__figuren.working()), { timeout: 8000 }).toBeGreaterThan(0);
});

const noScroll = (sheet) => sheet.evaluate((el) => el.scrollHeight <= el.clientHeight);

async function dev(page, ...names) {
  await page.getByRole('button', { name: 'Test-Modus' }).click();
  for (const name of names) await page.getByRole('dialog').getByRole('button', { name, exact: true }).click();
  await page.getByRole('button', { name: 'Schließen' }).click();
}

test('Vorspulen zeigt, was dazukam und warum nichts mehr kommt', async ({ page }) => {
  await page.goto('/?dev=1');
  await dev(page, '1 Stunde weg');
  await expect(page.getByTestId('res-alloy').locator('..')).toContainText('+10');
  await expectGoodLayout(page);
  await page.getByRole('button', { name: /^1 h weg: .*\+10 Legierung/ }).click();
  const report = page.getByRole('dialog', { name: 'Während du weg warst' });
  await expect(report.getByTestId('away-alloy')).toContainText('im Ausgang');
  await report.getByRole('button', { name: 'Schließen' }).click();
  await expect(page.getByRole('button', { name: /h weg:/ })).toHaveCount(0);
  await dev(page, '+1000 je Ressource', '1 Stunde weg');
  await page.getByRole('button', { name: /^1 h weg: Es kam nichts dazu/ }).click();
  await expect(report.getByTestId('away-alloy')).toContainText('Lager übervoll: 1,2k Legierung, Platz ist für 400');
  expect(await noScroll(report)).toBe(true);
});

test('Bauen kostet Legierung, Einsammeln bringt neue', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  await expect(page.getByTestId('res-alloy')).toHaveText('260');
  await tapTile(page, testInfo.project.use, 3, 6);
  await page.getByRole('dialog').getByRole('button', { name: /Wohnturm/ }).click();
  await expect(page.getByTestId('res-alloy')).toHaveText('240');
  await dev(page, 'Bau sofort fertig', '1 Stunde weg');
  const main = page.getByTestId('main-action');
  await expect(main).toContainText('Einsammeln: 10 Legierung');
  await expectGoodLayout(page);
  await main.click();
  await expect(page.getByTestId('res-alloy')).toHaveText('250');
  await page.getByRole('button', { name: 'Lager' }).click();
  const store = page.getByRole('dialog', { name: 'Lager' });
  await expect(store.getByTestId('store-alloy')).toContainText('250 / 400');
  await expectGoodLayout(page);
  expect(await noScroll(store)).toBe(true);
});

test('Depot platzieren, ein Gebäude versetzen und zurücknehmen', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  await tapTile(page, testInfo.project.use, 3, 6);
  await page.getByRole('dialog').getByRole('button', { name: 'Industrie' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Speicherdepot/ }).click();
  const build = page.getByRole('button', { name: 'Hier bauen' });
  await expect(build).toBeEnabled();
  await expectGoodLayout(page);
  // Auf den Kern gelegt passt es nicht, daneben wieder.
  await tapTile(page, testInfo.project.use, 5, 7);
  await expect(build).toBeDisabled();
  await tapTile(page, testInfo.project.use, 3, 8);
  await build.click();
  await expect(page.getByTestId('main-action')).toContainText('Speicherdepot: noch 0:');
  await dev(page, 'Bau sofort fertig');

  await tapTile(page, testInfo.project.use, 3, 8);
  const sheet = page.getByRole('dialog', { name: 'Speicherdepot' });
  await expect(sheet).toContainText('Lagerplatz');
  await expectGoodLayout(page);
  expect(await noScroll(sheet)).toBe(true);
  await sheet.getByRole('button', { name: 'Versetzen' }).click();
  await tapTile(page, testInfo.project.use, 7, 9);
  await page.getByRole('button', { name: 'Hierhin' }).click();
  await expect(page.getByRole('button', { name: 'Rückgängig' })).toBeEnabled();
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await tapTile(page, testInfo.project.use, 3, 8);
  await expect(sheet).toBeVisible();
});

test('Kern 7 hat drei Bautrupps mit eigenem Sheet', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  await dev(page, ...Array(6).fill('Kern +1 Stufe'), 'Lager füllen');
  await tapTile(page, testInfo.project.use, 3, 6);
  await page.getByRole('dialog').getByRole('button', { name: /Wohnturm/ }).click();
  await page.getByTestId('main-action').click();
  const sheet = page.getByRole('dialog', { name: 'Bautrupps' });
  await expect(sheet).toContainText(/Trupp 2: \d+ Leute, frei/);
  await expectGoodLayout(page);
  await sheet.getByRole('button', { name: /Trupp 1: .*Wohnturm/ }).click();
  await expect(page.getByRole('dialog', { name: 'Wohnturm' })).toBeVisible();
});

test('Leute: Knopf, Sheet, Zuzug und Hunger', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  await dev(page, 'Kern +1 Stufe', 'Lager füllen');
  const button = page.getByRole('button', { name: /^Leute/ });
  await expect(button).toHaveText('6');
  await button.click();
  const sheet = page.getByRole('dialog', { name: 'Leute' });
  await expect(sheet.getByTestId('people')).toHaveText('6 / 8');
  await expect(sheet).toContainText('Der Nächste zieht in');
  await expect(sheet).toContainText('6 Leute im Trupp: Bauen dauert 60\u00a0% länger');
  await expectGoodLayout(page);
  expect(await sheet.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('leute.png') });
  await sheet.getByRole('button', { name: 'Schließen' }).click();

  await dev(page, 'Wohnplätze füllen');
  await expect(button).toHaveText('8');
  // Der Kern liefert für 13 Leute nicht genug.
  await dev(page, '+5 Leute', 'Nahrung leer', '1 Stunde weg');
  await expect(button).toHaveText('13 !');
  await expectGoodLayout(page);
  await button.click();
  await expect(sheet).toContainText('Nahrung fehlt: Niemand zieht zu.');
  await sheet.getByRole('button', { name: 'Schließen' }).click();
  await tapTile(page, testInfo.project.use, 3, 6);
  await expect(page.getByRole('dialog')).toContainText('Deine Leute hungern');
  expect(await noScroll(page.getByRole('dialog'))).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('hunger-bauen.png') });
});

test('Ressource antippen zeigt Herkunft und Verbrauch', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('list', { name: 'Ressourcen' }).getByRole('button', { name: /Energie/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Energie' });
  await expect(sheet).toContainText('Kommandokern');
  await expect(sheet.getByTestId('flow-net')).toContainText('+20');
  await expectGoodLayout(page);
  expect(await noScroll(sheet)).toBe(true);
});

/** Eine Wasserkachel des eigenen Baufelds, auf der kein Knopf liegt (das Gelände ist zufällig). */
async function waterTile(page) {
  return page.evaluate((key) => {
    const { base } = JSON.parse(localStorage.getItem(key));
    return base.tiles
      .map((tile, i) => ({ ...tile, x: i % base.w, y: Math.floor(i / base.w) }))
      .filter(({ t }) => t === 'water')
      .map(({ x, y }) => [x, y])
      .find(([x, y]) => {
        const at = window.__karte.screenOf(x, y);
        // Oben kann jederzeit eine Meldung erscheinen ("Titan gefunden").
        return at.y > 160 && document.elementFromPoint(at.x, at.y)?.dataset.testid === 'world-map';
      });
  }, 'frontline-helion-save');
}

test('Gesperrte Karte, Kühlpumpe auf Wasser', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  await tapTile(page, testInfo.project.use, 3, 6);
  const menu = page.getByRole('dialog', { name: 'Bauen auf Boden' });
  await menu.getByRole('button', { name: 'Industrie' }).click();
  const locked = menu.getByRole('button', { name: /Fabrikator/ });
  await expect(locked).toContainText('ab Kern 3');
  await expect(locked).toBeDisabled();
  await expectGoodLayout(page);
  expect(await noScroll(menu)).toBe(true);
  await menu.getByRole('button', { name: 'Schließen' }).click();

  await dev(page, 'Kern +1 Stufe');
  await expect(page.getByTestId('main-action')).toBeVisible();
  // Liegt das ganze Wasser unter Knöpfen oder außer Sicht, hilft eine neue Kolonie.
  let water1 = await waterTile(page);
  for (let i = 0; !water1 && i < 10; i++) {
    await dev(page, 'Neue Kolonie', 'Kern +1 Stufe');
    water1 = await waterTile(page);
  }
  const [x, y] = water1;
  await tapTile(page, testInfo.project.use, x, y);
  const water = page.getByRole('dialog', { name: 'Bauen auf Wasser' });
  await water.getByRole('button', { name: /Kühlpumpe/ }).click();
  await dev(page, 'Bau sofort fertig');
  await tapTile(page, testInfo.project.use, x, y);
  const pump = page.getByRole('dialog', { name: 'Kühlpumpe' });
  await expect(pump).toContainText('Kühlt');
  await expectGoodLayout(page);
  expect(await noScroll(pump)).toBe(true);
});

test('Ausbau einreihen und herausnehmen, Spule laden und zünden', async ({ page }, testInfo) => {
  const use = testInfo.project.use;
  await page.goto('/?dev=1');
  await dev(page, ...Array(3).fill('Kern +1 Stufe'), 'Lager füllen', '+1000 je Ressource');
  const build = async (name, x, y, group = 'Versorgung') => {
    await tapTile(page, use, x, y);
    await page.getByRole('dialog').getByRole('button', { name: group }).click();
    await page.getByRole('dialog').getByRole('button', { name }).click();
  };
  await build(/Fabrikator/, 3, 8, 'Industrie');
  await page.getByRole('button', { name: 'Hier bauen' }).click();
  await dev(page, 'Bau sofort fertig');
  await build(/Überladungsspule/, 8, 5, 'Industrie');
  await dev(page, 'Bau sofort fertig');
  await build(/Wohnturm/, 3, 5);
  await dev(page, 'Bau sofort fertig');
  // Beide Trupps (Kern 4) belegen.
  await build(/Wohnturm/, 4, 5);
  await build(/Wasserrecycler/, 3, 6);

  await tapTile(page, use, 3, 5);
  const tower = page.getByRole('dialog', { name: 'Wohnturm' });
  await tower.getByRole('button', { name: /Einreihen/ }).click();
  await page.getByTestId('main-action').click();
  const crews = page.getByRole('dialog', { name: 'Bautrupps' });
  await expect(crews).toContainText('Warteschlange 1/1');
  await expectGoodLayout(page);
  expect(await noScroll(crews)).toBe(true);
  await crews.getByRole('button', { name: /herausnehmen/ }).click();
  await expect(crews).toContainText('Warteschlange 0/1');
  await crews.getByRole('button', { name: 'Schließen' }).click();

  await dev(page, 'Spule voll laden');
  await tapTile(page, use, 8, 5);
  const coil = page.getByRole('dialog', { name: 'Überladungsspule' });
  await expect(coil.getByTestId('charge')).toHaveText('400 / 400');
  await expectGoodLayout(page);
  expect(await noScroll(coil)).toBe(true);
  await coil.getByRole('button', { name: /Zünden/ }).click();
  await expect(page.getByTestId('main-action')).toContainText('Zündung: noch');
  await expectGoodLayout(page);
});

/** Linke obere Kachel des ersten Gebäudes eines Typs. */
const tileOf = (page, type) =>
  page.evaluate(
    ([key, wanted]) => {
      const b = JSON.parse(localStorage.getItem(key)).base.buildings.find((other) => other.type === wanted);
      return b && [b.x, b.y];
    },
    ['frontline-helion-save', type],
  );

test('Vier Wohntürme verschmelzen, ausbauen und trennen', async ({ page }, testInfo) => {
  const use = testInfo.project.use;
  await page.goto('/?dev=1');
  await dev(page, 'Arkologie', 'Kern +1 Stufe', 'Lager füllen');
  await expect.poll(() => tileOf(page, 'habitat')).toBeTruthy();
  await tapTile(page, use, ...(await tileOf(page, 'habitat')));
  const tower = page.getByRole('dialog', { name: 'Wohnturm' });
  await expectGoodLayout(page);
  expect(await noScroll(tower)).toBe(true);
  await tower.getByRole('button', { name: 'Zur Arkologie verschmelzen' }).click();
  await expect.poll(() => tileOf(page, 'arcology')).toBeTruthy();
  await tapTile(page, use, ...(await tileOf(page, 'arcology')));
  const site = page.getByRole('dialog', { name: 'Arkologie' });
  await expect(site).toContainText('Wird verschmolzen');
  await expect(site.getByRole('button', { name: 'Verschmelzen abbrechen' })).toBeVisible();
  await expectGoodLayout(page);
  expect(await noScroll(site)).toBe(true);
  await site.getByRole('button', { name: 'Schließen' }).click();
  await dev(page, 'Bau sofort fertig');

  await expect.poll(() => tileOf(page, 'arcology')).toBeTruthy();
  const at = await tileOf(page, 'arcology');
  await tapTile(page, use, ...at);
  const sheet = page.getByRole('dialog', { name: 'Arkologie' });
  await expect(sheet.getByRole('button', { name: 'Trennen' })).toBeVisible();
  await expectGoodLayout(page);
  expect(await noScroll(sheet)).toBe(true);
  await sheet.getByRole('button', { name: /Auf Stufe 2/ }).click();
  await dev(page, 'Bau sofort fertig');
  await tapTile(page, use, ...at);
  await sheet.getByRole('button', { name: 'Trennen' }).click();
  await expect.poll(() => tileOf(page, 'habitat')).toBeTruthy();
});

test('Plasmakraftwerk und Großschmelze passen ins Sheet', async ({ page }, testInfo) => {
  const use = testInfo.project.use;
  await page.goto('/?dev=1');
  for (const [name, part, title, action] of [
    ['Großschmelze', 'smelter', 'Nanoschmelze', 'Zur Großschmelze verschmelzen'],
    ['Plasmakraftwerk', 'coil', 'Überladungsspule', 'Zum Plasmakraftwerk verschmelzen'],
  ]) {
    await dev(page, name);
    const type = name === 'Großschmelze' ? 'megasmelter' : 'plasmaplant';
    await expect.poll(() => tileOf(page, part)).toBeTruthy();
    await tapTile(page, use, ...(await tileOf(page, part)));
    await page.getByRole('dialog', { name: title }).getByRole('button', { name: action }).click();
    await dev(page, 'Bau sofort fertig');
    await expect.poll(() => tileOf(page, type)).toBeTruthy();
    await tapTile(page, use, ...(await tileOf(page, type)));
    const sheet = page.getByRole('dialog', { name });
    await expect(sheet.getByRole('button', { name: 'Trennen' })).toBeVisible();
    await expectGoodLayout(page);
    expect(await noScroll(sheet)).toBe(true);
    await sheet.getByRole('button', { name: 'Schließen' }).click();
  }
});

test('Sonde: Weg ins Dunkle stecken, losfliegen, umlenken, Weg zeigen', async ({ page }, testInfo) => {
  const use = testInfo.project.use;
  await page.goto('/?dev=1');
  await page.waitForFunction(() => window.__karte);
  await dev(page, 'Sonde unverwundbar');
  // Ein Tipp ins Dunkle setzt den ersten Punkt.
  const first = await page.evaluate(() => window.__karte.beside(0, -25, 8));
  expect(await page.evaluate((p) => window.__karte.known(p.x, p.y), first)).toBe(false);
  await press(page, use, first.screen);
  const hint = page.getByRole('status');
  await expect(hint).toContainText('25 von 60 Kacheln · 100 Energie · 50 s');
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByRole('button', { name: 'Losfliegen' })).toBeDisabled();
  await press(page, use, first.screen);
  await page.getByRole('button', { name: 'Losfliegen' }).click();
  await expect(page.getByTestId('res-energy')).toHaveText('0');
  await expect(page.getByTestId('main-action')).toContainText('Sonde: noch');

  await page.getByRole('button', { name: 'Sonde', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Lichtsonde' });
  await expect(sheet).toContainText('Unterwegs');
  await expectGoodLayout(page);
  expect(await noScroll(sheet)).toBe(true);
  await sheet.getByRole('button', { name: 'Hier anhalten' }).click();
  await expect(page.getByTestId('main-action')).toContainText('Sonde beobachtet');

  await dev(page, '+1000 je Ressource');
  await page.getByRole('button', { name: 'Sonde', exact: true }).click();
  await sheet.getByRole('button', { name: 'Neuer Weg' }).click();
  const second = await page.evaluate(() => window.__karte.beside(8, -30, 8));
  await press(page, use, second.screen);
  await page.getByRole('button', { name: 'Losfliegen' }).click();
  await dev(page, 'Sonde sofort am Ziel');
  await expect.poll(() => page.evaluate((p) => window.__karte.known(p.x, p.y), second)).toBe(true);
  await expectGoodLayout(page);

  // Alles hell: ein Ziel ansehen und den Weg dorthin zeigen.
  await dev(page, 'Alles aufdecken', 'Segment andocken');
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Verkleinern' }).click();
  await tapSite(page, use);
  await page.getByRole('dialog').getByRole('button', { name: 'Weg zeigen' }).click();
  await expect(page.getByRole('status')).toContainText('Weg zu:');
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Schließen' }).click();

  await dev(page, 'Karte wieder dunkel');
  await page.getByRole('navigation').getByRole('button', { name: 'Ring' }).click();
  await expectGoodLayout(page);
});

test('Stand aus 0.6.0: Kosten zurück und ein Hinweis, der einmal erscheint', async ({ page }) => {
  await page.goto('/');
  // Erst auf einer leeren Seite schreiben, sonst überschreibt das laufende Spiel den Stand.
  await page.goto('/icon-gibt-es-nicht.txt');
  await page.evaluate(
    ([key, save]) => localStorage.setItem(key, save),
    ['frontline-helion-save', JSON.stringify({ ...oldSave, lastTick: Date.now(), simTime: Date.now() })],
  );
  await page.goto('/');
  const notice = page.getByRole('button', { name: /Sonden fliegen den Weg/ });
  await expect(notice).toContainText('200 Legierung zurück');
  await expectGoodLayout(page);
  await notice.click();
  await page.reload();
  await expect(page.getByTestId('world-map')).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test('Station bauen, Straße ziehen, Titan kommt an', async ({ page }) => {
  await page.goto('/?dev=1');
  const dev = async (...names) => {
    await page.getByRole('button', { name: 'Test-Modus' }).click();
    for (const name of names) await page.getByRole('button', { name, exact: true }).click();
    await page.getByRole('dialog', { name: 'Test-Modus' }).getByRole('button', { name: 'Schließen' }).click();
  };
  await dev('Kern +1 Stufe', 'Kern +1 Stufe', '+1000 je Ressource', 'Fundstellen aufdecken');
  await expect(page.getByRole('list', { name: 'Ressourcen' }).getByRole('listitem')).toHaveCount(8);
  await expectGoodLayout(page);

  await page.locator('.map__notice').click();
  const sheet = page.getByRole('dialog', { name: /Titan|Helium/ });
  await expect(sheet).toBeVisible();
  await expectGoodLayout(page);
  await sheet.getByRole('button', { name: /Station bauen/ }).click();
  await expect(sheet).toBeHidden();
  await dev('Bau sofort fertig', 'Alles aufdecken');

  // Die Station auf der Karte antippen.
  const tap = await page.evaluate(() => {
    const { stations } = JSON.parse(localStorage.getItem('frontline-helion-save'));
    return window.__karte.screenOfWorld(stations[0].x + 1.5, stations[0].y + 1.5);
  });
  await page.mouse.click(tap.x, tap.y);
  const station = page.getByRole('dialog', { name: /Titanmine|Heliumsammler/ });
  await expect(station).toContainText('Ohne Straße');
  await expectGoodLayout(page);
  await station.getByRole('button', { name: 'Straße ziehen' }).click();
  await expect(page.locator('.map__hint')).toContainText('Legierung');
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Bauen', exact: true }).click();
  await dev('Bau sofort fertig', '1 Stunde weg');
  const gained = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('frontline-helion-save'));
    return save.res.titan + save.res.helium;
  });
  expect(gained).toBeGreaterThan(1);
});

test('Außenposten: ansehen, Turm bauen, Straße ziehen, Ring', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  const dev = async (...names) => {
    await page.getByRole('button', { name: 'Test-Modus' }).click();
    for (const name of names) await page.getByRole('button', { name, exact: true }).click();
    await page.getByRole('dialog', { name: 'Test-Modus' }).getByRole('button', { name: 'Schließen' }).click();
  };
  // Alles aufgedeckt, damit in jeder Zufallswelt eine Straße dorthin geht.
  await dev('Alles aufdecken', 'Außenposten sofort', '+1000 je Ressource');
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('frontline-helion-save')).outposts);
  await expect.poll(async () => (await read()).length).toBe(1);

  // "Meine Basis" springt der Reihe nach durch Basis und Außenposten.
  const toPost = async () => {
    const [target] = await read();
    for (let i = 0; i < 2; i++) {
      await page.getByRole('button', { name: 'Meine Basis' }).click();
      if (await atPost(page, target)) return;
    }
    throw new Error('Außenposten nicht erreicht');
  };
  await toPost();
  const [post] = await read();
  const screen = (dx, dy) =>
    page.evaluate(([x, y]) => window.__karte.screenOfWorld(x, y), [post.x + dx + 0.5, post.y + dy + 0.5]);
  const command = await screen(3, 3);
  await page.mouse.click(command.x, command.y);
  const sheet = page.getByRole('dialog', { name: 'Leitstand' });
  await expect(sheet).toContainText('Versorgung');
  await expectGoodLayout(page);
  await page.screenshot({ path: testInfo.outputPath('leitstand.png') });
  await sheet.getByRole('button', { name: 'Straße ziehen' }).click();
  await expect(page.locator('.map__hint')).toContainText('Legierung');
  await page.getByRole('button', { name: 'Bauen', exact: true }).click();

  // Auf einer freien Bodenkachel einen Turm setzen.
  await toPost();
  // Nicht unter den Knöpfen der Karte: Das Gelände ist zufällig, der Bildschirm klein.
  // Der Geschützturm braucht 2 × 2 freie Kacheln.
  const fits = (i) => i % 8 < 7 && [i, i + 1, i + 8, i + 9].every((k) => post.tiles[k]?.t === 'ground');
  const free = post.tiles.map((t, i) => ({ ...t, i })).filter(({ i }) => fits(i) && (i % 8 < 2 || i % 8 > 4));
  let tile;
  for (const { i } of free) {
    tile = await screen(i % 8, Math.floor(i / 8));
    const open = ({ x, y }) => document.elementFromPoint(x, y)?.dataset.testid === 'world-map';
    if (await page.evaluate(open, tile)) break;
  }
  await page.mouse.click(tile.x, tile.y);
  const menu = page.getByRole('dialog');
  await menu.getByRole('button', { name: /Geschützturm/ }).click();
  await dev('Bau sofort fertig');
  await expect.poll(async () => (await read())[0].buildings.length).toBe(2);
  await page.screenshot({ path: testInfo.outputPath('aussenposten.png') });
  await expectGoodLayout(page);

  await page.getByRole('navigation').getByRole('button', { name: 'Ring' }).click();
  await expectGoodLayout(page);
  await page.screenshot({ path: testInfo.outputPath('ring.png') });
});

test('Baumenü: Infos beim Drüberfahren oder Antippen, feste Höhe, Kombi an der Stelle', async ({ page }, testInfo) => {
  const use = testInfo.project.use;
  await page.goto('/?dev=1');
  for (const [x, y] of [[3, 5], [4, 5]]) {
    await tapTile(page, use, x, y);
    await page.getByRole('dialog').getByRole('button', { name: /^Wohnturm/ }).click();
    await dev(page, 'Bau sofort fertig');
    // Ab Kern 3 sind vier Wohntürme erlaubt.
    await dev(page, 'Kern +1 Stufe');
  }
  await tapTile(page, use, 3, 6);
  const menu = page.getByRole('dialog', { name: 'Bauen auf Boden' });
  const about = (name) => menu.getByRole('region', { name: `Über ${name}` });
  const look = async (name) => {
    const card = menu.getByRole('button', { name: new RegExp(`^${name}`) });
    // force: Gesperrte Karten gelten für Playwright als nicht bedienbar.
    await (use.hasTouch ? card.tap({ force: true }) : card.hover({ force: true }));
    await expect(about(name)).toBeVisible();
  };
  const height = () => menu.evaluate((el) => el.getBoundingClientRect().height);

  await look('Hydrokultur');
  const before = await height();
  await expect(about('Hydrokultur')).toContainText('Lässt sich nicht verschmelzen');
  await look('Wohnturm');
  await expect(about('Wohnturm')).toContainText('Hier stehen dann 3 von 4 richtig.');
  await look('Kühlpumpe');
  await expect(about('Kühlpumpe').getByRole('button')).toHaveText('Steht nur auf Wasser. Tippe dort eine Kachel an.');
  await page.screenshot({ path: testInfo.outputPath('versorgung.png') });

  await menu.getByRole('button', { name: 'Industrie' }).click();
  await look('Nanoschmelze');
  await expect(about('Nanoschmelze')).toContainText(/Kombi.*: Großschmelze/);
  await look('Überladungsspule');
  await expect(about('Überladungsspule').getByRole('button')).toContainText('Ab Kern 4');
  await page.screenshot({ path: testInfo.outputPath('industrie.png') });
  for (const [group, text] of [['Verteidigung', 'Plasmaturm'], ['Armee', 'Kaserne']]) {
    await menu.getByRole('button', { name: group }).click();
    await expect(menu).toContainText(text);
    await expectGoodLayout(page);
    await page.screenshot({ path: testInfo.outputPath(`${group}.png`) });
  }
  expect(await height()).toBe(before);
  expect(await noScroll(menu)).toBe(true);
  await expectGoodLayout(page);

  // Bis hier wurde nichts gebaut; erst der Knopf (oder mit der Maus die Karte) baut.
  await menu.getByRole('button', { name: 'Versorgung' }).click();
  await look('Wasserrecycler');
  await about('Wasserrecycler').getByRole('button', { name: /^Bauen/ }).click();
  await expect(menu).toBeHidden();
  await expect(page.getByTestId('main-action')).toContainText('Wasserrecycler');
});

test('Hauptbasis: Türme stellen, Horde abspielen, Schäden sehen', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  const dev = async (...names) => {
    await page.getByRole('button', { name: 'Test-Modus' }).click();
    for (const name of names) await page.getByRole('button', { name, exact: true }).click();
    await page.getByRole('dialog', { name: 'Test-Modus' }).getByRole('button', { name: 'Schließen' }).click();
  };
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('frontline-helion-save')));

  // Ohne Türme kommt die Horde durch und beschädigt Gebäude.
  await dev('Horde auf Basis ansehen');
  await expect.poll(async () => Object.keys((await read()).wear).some((key) => key.startsWith('base:'))).toBe(true);
  await page.getByRole('button', { name: /kam durch/ }).click();
  await expect(page.locator('.map__hint')).toContainText('Horde');
  await page.getByRole('slider', { name: 'Stelle im Überfall' }).press('End');
  await expect(page.locator('.replay p')).toHaveText(/^Getroffen: /);
  await expectGoodLayout(page);
  await page.screenshot({ path: testInfo.outputPath('durchbruch.png') });
  await page.getByRole('button', { name: 'Schließen' }).click();

  await page.getByRole('button', { name: /Überfälle und Abwehr/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Überfälle und Abwehr' });
  await expect(sheet.locator('.raid').first()).toContainText('Hauptbasis');
  await expect(sheet.getByRole('button', { name: /Trupp schicken/ }).first()).toBeVisible();
  await expectGoodLayout(page);
  await sheet.getByRole('button', { name: 'Schließen' }).click();

  // Vantas große Türme: normale Höchstzahl, dazu eine Wachstube.
  await dev('Alles reparieren', 'Vanta', 'Türme sofort', 'Nest greift Basis an');
  await expect.poll(async () => (await read()).base.buildings.filter((b) => b.type === 'plasma').length).toBe(2);
  await expect(page.locator('.map__notice--alarm')).toContainText('deiner Hauptbasis');
  await expectGoodLayout(page);
});

test('Überfälle: Übersicht, Turm setzen, Schaden sehen, Trupp schicken', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  const dev = async (...names) => {
    await page.getByRole('button', { name: 'Test-Modus' }).click();
    for (const name of names) await page.getByRole('button', { name, exact: true }).click();
    await page.getByRole('dialog', { name: 'Test-Modus' }).getByRole('button', { name: 'Schließen' }).click();
  };
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('frontline-helion-save')));
  const shot = (name) => page.screenshot({ path: testInfo.outputPath(`${name}.png`) });

  // Eine Straße zum Außenposten.
  // Alles aufgedeckt, damit in jeder Zufallswelt eine Straße dorthin geht.
  await dev('Alles aufdecken', 'Außenposten sofort', '+1000 je Ressource');
  const [post] = (await read()).outposts;
  await expect(async () => {
    await page.getByRole('button', { name: 'Meine Basis' }).click();
    expect(await atPost(page, post)).toBe(true);
  }).toPass();
  const command = await page.evaluate(([x, y]) => window.__karte.screenOfWorld(x, y), [post.x + 3.5, post.y + 3.5]);
  await page.mouse.click(command.x, command.y);
  await page.getByRole('button', { name: 'Straße ziehen' }).click();
  await page.getByRole('button', { name: 'Bauen', exact: true }).click();
  await dev('Bau sofort fertig', '+1000 je Ressource', 'Streuner jetzt');

  // Die Übersicht nennt Stärke und Abwehr.
  const shield = page.getByRole('button', { name: /Überfälle und Abwehr/ });
  const sheet = page.getByRole('dialog', { name: 'Überfälle und Abwehr' });
  await shield.click();
  await expect(sheet.locator('.raid').first()).toContainText('Abwehr 0');
  await expectGoodLayout(page);
  await shot('ueberfaelle');
  await sheet.locator('.raid').first().click();
  await expect(page.locator('.map__hint')).toContainText('Stärke');
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Schließen' }).click();

  // Ein Turm am vorgeschlagenen Platz.
  await shield.click();
  await sheet.getByRole('button', { name: /Straßenturm setzen/ }).click();
  await expect(page.locator('.map__hint')).toContainText('Titan');
  await expectGoodLayout(page);
  await shot('turm-setzen');
  await page.getByRole('button', { name: 'Hier bauen' }).click();
  await dev('Bau sofort fertig', 'Straße beschädigen', 'Straße beschädigen');
  await expect.poll(async () => (await read()).roadTowers.length).toBe(1);

  // Der Ring zeigt den Schaden, ein Tipp darauf führt hin.
  const ring = page.getByRole('navigation').getByRole('button', { name: /Ring/ });
  await expect(ring).toHaveAccessibleName(/Schäden/);
  await ring.click();
  await shot('ring-schaden');
  await page.getByRole('navigation').getByRole('button', { name: 'Karte' }).click();

  await shield.click();
  await expect(sheet.getByTestId('condition')).toContainText('Schwer beschädigt, leistet 60 %');
  await expectGoodLayout(page);
  await sheet.getByRole('button', { name: /Trupp schicken/ }).click();
  await expect(sheet).toContainText('Ein Trupp ist unterwegs');
  await expectGoodLayout(page);
  await shot('trupp');
  await sheet.getByRole('button', { name: 'Schließen' }).click();
  await dev('Bau sofort fertig');
  await expect(ring).not.toHaveAccessibleName(/Schäden/);

  // Turm antippen und ausbauen, dabei sind alle Schäden zu sehen.
  await dev('Alles beschädigen', 'Versorgung 30 %');
  const [tower] = (await read()).roadTowers;
  const index = tower.seg * 120 * 64 + tower.tile;
  const at = await page.evaluate(([x, y]) => window.__karte.show(x, y), [(index % 64) + 0.5, Math.floor(index / 64) + 0.5]);
  await page.mouse.click(at.x, at.y);
  const towerSheet = page.getByRole('dialog', { name: 'Straßenturm' });
  await expect(towerSheet).toContainText('Stufe 2 (Stärke 17,5)');
  await expect(towerSheet.getByTestId('condition')).toContainText('Angeschlagen, leistet 90 %');
  await expectGoodLayout(page);
  await shot('turm');
  // Derselbe Turm kämpft bei jeder Fraktion anders, und jede Erklärung passt ins Sheet.
  await towerSheet.getByRole('button', { name: 'Schließen' }).click();
  for (const [faction, text] of [['Ferron', 'Drohnen'], ['Vanta', 'Versteck'], ['Kael', 'Granaten'], ['Aurora', 'Strahl']]) {
    await dev(faction);
    await page.mouse.click(at.x, at.y);
    await expect(towerSheet).toContainText(text);
    await expectGoodLayout(page);
    await shot(`turm-${faction}`);
    await towerSheet.getByRole('button', { name: 'Schließen' }).click();
    await shield.click();
    await expectGoodLayout(page);
    await shot(`abwehr-${faction}`);
    await sheet.getByRole('button', { name: 'Schließen' }).click();
  }
  await page.mouse.click(at.x, at.y);
  await towerSheet.getByRole('button', { name: /Stufe 2/ }).click();
  await dev('Bau sofort fertig');
  await expect.poll(async () => (await read()).roadTowers[0].lvl).toBe(2);

  await dev('Alles reparieren');
  await expect.poll(async () => Object.keys((await read()).wear).length).toBe(0);

  // Warnung vorher, danach der Rückblick zum Abspielen.
  await dev('Überfall in 25 min');
  const alarm = page.locator('.map__notice--alarm');
  await expect(alarm).toContainText('Deine Abwehr');
  await expectGoodLayout(page);
  await shot('warnung');
  await alarm.click();
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'Schließen' }).click();
  await dev('1 Stunde weg');
  await page.locator('.map__notice').click();
  await expect(page.locator('.map__hint')).toContainText('Überfall 1 von');
  await expect(page.getByRole('button', { name: 'Nochmal' })).toBeVisible();
  await expect(page.locator('.replay p')).toHaveText(/^(Spähtrupp|Rudel|Horde) rückt an|^Es verteidigen: /);
  // Die Karte geht nah heran und läuft mit.
  await expect.poll(() => page.evaluate(() => window.__karte.camera().tile)).toBeGreaterThanOrEqual(24);
  await expectGoodLayout(page);
  await shot('rueckblick');
  // Vorspulen: Tempo ändern, mit dem Regler ans Ende springen und wieder zurück.
  await page.getByRole('button', { name: /^Tempo 1-fach/ }).click();
  await expect(page.getByRole('button', { name: /^Tempo 2-fach/ })).toBeVisible();
  const slider = page.getByRole('slider', { name: 'Stelle im Überfall' });
  await slider.press('End');
  await expect(slider).toHaveAttribute('aria-valuetext', 'Ende');
  await expect(page.locator('.replay p')).toHaveText(/^Getroffen: |abgewehrt/);
  await slider.press('Home');
  await expect(slider).not.toHaveAttribute('aria-valuetext', 'Ende');
  // Angesehen heißt weg, höchstens die ungesehenen bleiben.
  const watched = (await read()).raidLog.filter((r) => !r.seen).length;
  await page.getByRole('button', { name: 'Schließen' }).click();
  const left = watched ? (await read()).raidLog.filter((r) => !r.seen).length : 0;
  expect((await read()).raidLog.some((r) => r.seen)).toBe(true);
  await shield.click();
  await expect(sheet.getByRole('button', { name: /Rückblick/ })).toHaveCount(left ? 1 : 0);
  await expectGoodLayout(page);
  await sheet.getByRole('button', { name: 'Schließen' }).click();

  // Aurora darf nur halb so viele Türme bauen.
  await dev('Überfall zum Ansehen');
  await expect.poll(async () => (await read()).outposts[0].buildings.map((b) => b.type).sort().join()).toBe('command,guard,turret');

  await dev('Horde zum Ansehen');
  await expect.poll(async () => (await read()).raidLog.at(-1).wave).toBe(2);

  await dev('Straße beschädigen', 'Draußen abreißen');
  await expect.poll(async () => (await read()).cuts.length).toBe(0);
});

test('Wachen: an der Wachstube die Straße wählen', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  await dev(page, 'Versorgungskette', 'Überfall zum Ansehen', 'Alles reparieren');
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('frontline-helion-save')));
  await expect.poll(async () => (await read()).outposts[0]?.buildings.some((b) => b.type === 'guard')).toBe(true);
  const guardOf = async () => {
    const [post] = (await read()).outposts;
    return { post, guard: post.buildings.find((b) => b.type === 'guard') };
  };
  const { post, guard } = await guardOf();
  const at = await page.evaluate(([x, y]) => window.__karte.show(x, y), [post.x + guard.x + 1, post.y + guard.y + 1]);
  await page.mouse.click(at.x, at.y);
  const sheet = page.getByRole('dialog', { name: 'Wachstube' });
  const button = sheet.getByRole('button', { name: /^Streife/ });
  await expect(button).toHaveText('Streife: Im Außenposten');
  await page.screenshot({ path: testInfo.outputPath('wachstube.png') });
  await expectGoodLayout(page);
  expect(await noScroll(sheet)).toBe(true);
  await button.click();
  const choice = page.getByRole('dialog', { name: 'Wohin geht die Streife?' });
  const roads = choice.getByRole('group').getByRole('button');
  await expect(roads.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(roads.nth(1)).toHaveText(/^Straße zur Basis, /);
  await expect(roads.nth(2)).toHaveText(/^Straße zu (Außenposten 2|Titan.*), (Nord|Süd|Ost|West)/);
  await page.screenshot({ path: testInfo.outputPath('streife.png') });
  await expectGoodLayout(page);
  expect(await noScroll(choice)).toBe(true);
  // Der Takt zeichnet alles jede Sekunde neu, die Knöpfe bleiben dabei dieselben.
  const before = await roads.nth(2).elementHandle();
  await page.waitForTimeout(1500);
  expect(await before.evaluate((el) => el.isConnected)).toBe(true);
  await roads.nth(2).click();
  await expect(choice).toBeHidden();
  await expect(sheet).toBeVisible();
  await expect(button).toHaveText(/^Streife: zu .* \(in \d:\d\d\)$/);
  await sheet.getByRole('button', { name: 'Schließen' }).click();
  await dev(page, 'Wachen sofort');
  await expect.poll(async () => (await guardOf()).guard).toMatchObject({ duty: 'road', dutyAt: 0, beat: expect.any(Number) });

  // Ferron hat keine Wachstube, dort wählt man im Schwarmknoten.
  await dev(page, 'Ferron');
  const node = post.buildings.find((b) => b.type === 'command');
  const there = await page.evaluate(([x, y]) => window.__karte.show(x, y), [post.x + node.x + 1, post.y + node.y + 1]);
  await page.mouse.click(there.x, there.y);
  const knot = page.getByRole('dialog', { name: 'Schwarmknoten' });
  await knot.getByRole('button', { name: /^Streife/ }).click();
  await expect(roads.nth(0)).toHaveText(/^Straße zur Basis, /);
  await roads.nth(1).click();
  await expect(knot.getByRole('button', { name: /^Streife/ })).toHaveText(/^Streife: zu .* \(in \d:\d\d\)$/);
  await page.screenshot({ path: testInfo.outputPath('schwarmknoten.png') });
  expect(await knot.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
});

test('Fraktionen: eigene Gebäudenamen in Sheet und Baumenü, alles passt', async ({ page }, testInfo) => {
  const use = testInfo.project.use;
  await page.goto('/?dev=1');
  await dev(page, 'Kern +1 Stufe');
  for (const [faction, core, house] of [['Ferron', 'Schwarmkern', 'Drohnenstock'], ['Vanta', 'Schattenkern', 'Schlupfwinkel'], ['Kael', 'Sturmkern', 'Wohncontainer']]) {
    await dev(page, faction);
    await tapTile(page, use, ...(await tileOf(page, 'core')));
    const sheet = page.getByRole('dialog', { name: core });
    await expect(sheet).toContainText('Kommandokern');
    await expectGoodLayout(page);
    expect(await noScroll(sheet)).toBe(true);
    await sheet.getByRole('button', { name: 'Schließen' }).click();

    await tapTile(page, use, 3, 6);
    const menu = page.getByRole('dialog', { name: 'Bauen auf Boden' });
    await expect(menu.getByRole('button', { name: new RegExp(`^${house}`) })).toBeVisible();
    for (const group of ['Industrie', 'Versorgung']) {
      await menu.getByRole('button', { name: group }).click();
      // Kein Name läuft aus seiner Karte.
      expect(await menu.locator('.pick, .combine').evaluateAll((cards) => cards.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent))).toEqual([]);
      expect(await noScroll(menu)).toBe(true);
      await expectGoodLayout(page);
    }
    await page.screenshot({ path: testInfo.outputPath(`${faction}.png`) });
    await menu.getByRole('button', { name: 'Schließen' }).click();
  }
});

test('Aussehen je Stufe: Test-Modus schaltet weiter, weit weg bleiben die Bilder sichtbar', async ({ page }) => {
  await page.goto('/?dev=1');
  await dev(page, 'Alles aufdecken', 'Außenposten sofort', 'Alles: nächstes Aussehen');
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('frontline-helion-save')));
  await expect.poll(async () => (await read()).outposts[0]?.buildings[0].lvl).toBe(3);
  // Der Kern wurde für den Außenposten auf 5 gehoben.
  const { base } = await read();
  expect(base.buildings.map((b) => b.lvl)).toEqual([7]);
  await page.evaluate(() => window.__karte.beside(0, 0, 8));
  // Weit weg ist der Kern kein einfarbiges Kästchen, sondern ein Bild mit mehreren Farben.
  const colors = () => page.evaluate(() => {
    const canvas = document.querySelector('[data-testid="world-map"]');
    const box = canvas.getBoundingClientRect();
    const ratio = canvas.width / box.width;
    const { x, y } = window.__karte.screenOf(5, 7);
    const { data } = canvas.getContext('2d').getImageData((x - box.left - 4) * ratio, (y - box.top - 4) * ratio, 16 * ratio, 16 * ratio);
    return new Set(new Uint32Array(data.buffer)).size;
  });
  // Gezeichnet wird erst im nächsten Bild.
  await expect.poll(colors).toBeGreaterThan(4);
});

test('Straße ausbauen: Stufe 2 über das Sheet, danach ein anderes Bild', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('frontline-helion-save')));
  await dev(page, 'Versorgungskette', '+1000 je Ressource');
  await expect.poll(async () => Object.keys((await read()).roads).length).toBeGreaterThan(0);
  const road = page.getByRole('dialog', { name: 'Straße' });
  const open = async () => {
    const at = await page.evaluate(() => window.__karte.toRoad(24));
    await page.mouse.click(at.x, at.y);
  };
  await open();
  await expect(road.getByTestId('status')).toContainText('Stufe 1 von 3');
  await expectGoodLayout(page);
  await page.screenshot({ path: testInfo.outputPath('strasse-ausbauen.png') });
  await road.getByRole('button', { name: /Ausbauen auf Stufe 2/ }).click();
  await expect(road.getByText('Ausbau auf Stufe 2:')).toBeVisible();
  await road.getByRole('button', { name: 'Schließen' }).click();
  await dev(page, 'Bau sofort fertig');
  await open();
  await expect(road.getByTestId('status')).toContainText('Stufe 2 von 3');
  await expectGoodLayout(page);
});

test('Versorgungskette: vom Außenposten aus weiterbauen, Versorgungsweg zeigen', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('frontline-helion-save')));
  const openPost = async (post) => {
    await expect(async () => {
      await page.getByRole('button', { name: 'Meine Basis' }).click();
      expect(await atPost(page, post)).toBe(true);
    }).toPass();
    const at = await page.evaluate(([x, y]) => window.__karte.screenOfWorld(x, y), [post.x + 3.5, post.y + 3.5]);
    await page.mouse.click(at.x, at.y);
    return page.getByRole('dialog', { name: 'Leitstand' });
  };
  // Kern 7 für zwei Außenposten.
  await dev(page, 'Alles aufdecken', ...Array(6).fill('Kern +1 Stufe'), 'Außenposten sofort', 'Außenposten sofort', '+1000 je Ressource');
  await expect.poll(async () => (await read()).outposts.length).toBe(2);
  const [near] = (await read()).outposts;
  let sheet = await openPost(near);
  await sheet.getByRole('button', { name: 'Straße ziehen' }).click();
  await page.getByRole('button', { name: 'Bauen', exact: true }).click();
  await dev(page, 'Bau sofort fertig');
  sheet = await openPost(near);
  await expect(sheet.getByTestId('supply-way')).toContainText('Außenposten 1');
  // Je nach Gelände hängt der zweite Posten schon am ersten, dann gibt es hier nichts zu tun.
  const relay = sheet.getByRole('button', { name: 'Weiterleiten' });
  if (await relay.count()) {
    await relay.click();
    await expectGoodLayout(page);
    await sheet.getByRole('button', { name: /^Außenposten 2/ }).click();
    await expect(page.locator('.map__hint')).toContainText('Legierung');
    await page.getByRole('button', { name: 'Bauen', exact: true }).click();
  } else await sheet.getByRole('button', { name: 'Schließen' }).click();

  // Die fertige Kette aus dem Test-Modus: Weg bis zur Titanmine.
  await dev(page, 'Versorgungskette');
  await expect.poll(async () => (await read()).outposts[0].id).not.toBe(near.id);
  sheet = await openPost((await read()).outposts[0]);
  await expectGoodLayout(page);
  await page.screenshot({ path: testInfo.outputPath('leitstand-kette.png') });
  await sheet.getByTestId('supply-way').click();
  await expect(page.locator('.map__hint')).toContainText('Basis › ');
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Schließen' }).click();
  await page.waitForTimeout(500);
});

test('Versorgung draußen: Bedarf, was ankommt und wann es wieder voll ist', async ({ page }, testInfo) => {
  await page.goto('/?dev=1');
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('frontline-helion-save')));
  await dev(page, 'Versorgungskette', '+1000 je Ressource', 'Versorgung 60 %');
  await expect.poll(async () => (await read()).outposts.length).toBeGreaterThan(0);
  const overview = page.getByRole('dialog', { name: 'Versorgung' });
  const open = async () => {
    await page.getByRole('button', { name: /^Lager/ }).click();
    await page.getByRole('dialog', { name: 'Lager' }).getByRole('button', { name: 'Versorgung draußen' }).click();
    await expect(overview).toBeVisible();
  };
  await open();
  await expect(overview.getByRole('button', { name: /^Außenposten 1.*Voll in/ })).toBeVisible();
  await expectGoodLayout(page);
  await page.screenshot({ path: testInfo.outputPath('versorgung-uebersicht.png') });
  // Antippen springt zum Leitstand, dort steht es ausführlich.
  await overview.getByRole('button', { name: /^Außenposten 1/ }).click();
  const post = page.getByRole('dialog', { name: 'Leitstand' });
  await expect(post.getByTestId('supply')).toContainText('Voll versorgt in etwa');
  await expectGoodLayout(page);
  await page.screenshot({ path: testInfo.outputPath('versorgung-leitstand.png') });
  await post.getByRole('button', { name: 'Schließen' }).click();

  // Ein Straßenturm nennt den Ort, der ihn versorgt.
  await dev(page, 'Überfall zum Ansehen');
  await open();
  await overview.getByRole('button', { name: /^Straßenturm/ }).click();
  const tower = page.getByRole('dialog', { name: 'Straßenturm' });
  await expect(tower.getByTestId('supply')).toContainText(/Kommt über.*(Basis|Außenposten)/);
  await expectGoodLayout(page);
  await page.screenshot({ path: testInfo.outputPath('versorgung-turm.png') });
  await tower.getByRole('button', { name: 'Schließen' }).click();

  // Unterbrochene Straße: Der Knopf warnt, die Übersicht nennt die Restzeit.
  await dev(page, 'Straße unterbrechen');
  await expect(page.getByRole('button', { name: 'Lager, draußen fehlt Versorgung' })).toBeVisible();
  await open();
  const broken = overview.getByRole('button', { name: /Unterbrochen, noch/ }).first();
  await expect(broken).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('versorgung-unterbrochen.png') });
  await overview.getByRole('button', { name: /mine.*Unterbrochen/i }).first().click();
  await expect(page.getByTestId('supply')).toContainText('Der Weg ist unterbrochen, frei in');
  await expectGoodLayout(page);
  await page.screenshot({ path: testInfo.outputPath('versorgung-station.png') });
});

test('Aurora: Stoßbetrieb und Gegenschlag', async ({ page }, testInfo) => {
  const { save, nest, smelter } = raidingAurora(Date.now());
  await page.addInitScript((text) => localStorage.getItem('frontline-helion-save') ?? localStorage.setItem('frontline-helion-save', text), save);
  await page.goto('/?dev=1');
  /** Stellt die Stelle in die Bildmitte und tippt sie an. */
  const tapAt = async ({ x, y }) => {
    const at = await page.evaluate(([cx, cy]) => window.__karte.show(cx, cy), [x, y]);
    await page.mouse.click(at.x, at.y);
  };

  await tapAt(smelter);
  const melt = page.getByRole('dialog', { name: 'Großschmelze' });
  await melt.getByRole('button', { name: 'Stoßbetrieb starten' }).click();
  await tapAt(smelter);
  await expect(melt).toContainText('Läuft noch');
  await expectGoodLayout(page);
  await page.screenshot({ path: testInfo.outputPath('stossbetrieb.png') });
  await melt.getByRole('button', { name: 'Schließen' }).click();

  await tapAt(nest);
  const sheet = page.getByRole('dialog', { name: 'Nest' });
  await expectGoodLayout(page);
  await sheet.getByRole('button', { name: /^Gegenschlag · nächster Überfall −/ }).click();
  await expect(sheet).toContainText('Deine Wache greift das Nest an');
  await expect(sheet).toContainText('fällt aus');
  await expectGoodLayout(page);
  await page.screenshot({ path: testInfo.outputPath('gegenschlag.png') });
});

/** Eigene Punkte, damit die Prüfung nicht an der aktuellen Testliste hängt. */
const POINTS = [
  { id: 'away', text: 'Eine Stunde weg', steps: [step('Lager halb voll'), step('1 Stunde weg')], tap: ['.map__notice'] },
  { id: 'home', text: 'Zur Basis', steps: [go('home', 'Zur Hauptbasis')] },
  { id: 'ring', text: 'Ring ansehen', tap: ['Ring'] },
  { id: 'melt', text: 'Großschmelze', steps: [parts('Großschmelze', 'megasmelter'), step('Großschmelze aufladen')] },
  { id: 'pack', text: 'Rudel', steps: [step('Rudel sammelt sich', { risky: true })] },
  { id: 'sortie', text: 'Gegenschlag', steps: [go('raider', 'Zum Nest')], tap: ['Gegenschlag'] },
];
const useOwnList = (page) => page.addInitScript((points) => (window.__testliste = [{ version: '0.6.34', title: 'Probe', points }]), POINTS);

test('Testliste: beim Spielen abhaken, Notiz schreiben, Ergebnis kopieren', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await useOwnList(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: /^Testliste/ })).toHaveCount(0);

  await page.goto('/?dev=1');
  await page.getByRole('button', { name: /^Testliste 0\// }).click();
  await page.getByRole('button', { name: 'Punkt für Punkt beim Spielen zeigen' }).click();
  const strip = page.getByRole('region', { name: 'Aktueller Testpunkt' });
  await expect(strip).toContainText('1.');
  await expectGoodLayout(page);

  // Passt springt weiter, Passt nicht bleibt für die Notiz stehen.
  await strip.getByRole('button', { name: 'Passt', exact: true }).click();
  await expect(strip.locator('p b')).toHaveText('2.');
  await strip.getByRole('button', { name: 'Passt nicht' }).click();
  await strip.getByRole('textbox').fill('Zahl fehlt');
  await expectGoodLayout(page);
  // Blättern lässt nichts vom vorigen Punkt stehen (Fehler in 0.6.34).
  for (const name of ['Nächster Punkt', 'Voriger Punkt', 'Nächster Punkt', 'Voriger Punkt']) {
    await strip.getByRole('button', { name }).click();
    expect(await strip.locator('.test-steps').count()).toBeLessThan(2);
  }
  await expect(strip.getByRole('textbox')).toHaveCount(1);

  // Der Punkt steht auch im offenen Test-Modus.
  await page.getByRole('button', { name: 'Test-Modus' }).click();
  await expect(page.getByRole('dialog', { name: 'Test-Modus' }).locator('.test-current')).toContainText('2.');
  await page.getByRole('dialog', { name: 'Test-Modus' }).getByRole('button', { name: 'Schließen' }).click();

  await page.reload();
  await strip.getByRole('button', { name: 'Liste' }).click();
  await page.getByRole('dialog', { name: 'Testliste' }).getByRole('button', { name: 'Ergebnis kopieren' }).click();
  await expect(page.getByText('Kopiert.')).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('1 passen, 1 passen nicht');
  expect(text).toContain('Notiz: Zahl fehlt');
  expect(text).toContain('Passt: 1\n');
});

test('Testliste: Schritte auslösen, der nächste Knopf leuchtet', async ({ page }) => {
  await useOwnList(page);
  await page.goto('/?dev=1');
  // Jeder Schritt nennt einen Knopf, den es im Test-Modus gibt.
  const names = await page.locator('.dev-chips .button-grid button').allTextContents();
  const wanted = [...TEST_LIST.flatMap(({ points }) => points), ...POINTS].flatMap((p) => p.steps ?? []).map((s) => s.dev).filter(Boolean);
  expect(wanted.filter((name) => !names.includes(name))).toEqual([]);

  const test = async (id) => {
    const nr = POINTS.findIndex((p) => p.id === id) + 1;
    await page.getByRole('button', { name: /^(Testliste|Liste)/ }).click();
    await page.getByRole('button', { name: `Punkt ${nr} im Spiel testen` }).click();
  };
  const strip = page.getByRole('region', { name: 'Aktueller Testpunkt' });

  await test('away');
  await expect(strip.locator('.test-glow')).toHaveText('Lager halb voll');
  await strip.getByRole('button', { name: 'Lager halb voll' }).click();
  await expect(strip.locator('.test-glow')).toHaveText('1 Stunde weg');
  await strip.getByRole('button', { name: '1 Stunde weg' }).click();
  await expect(page.locator('.map__notice')).toHaveAttribute('data-test-glow', '');
  await expectGoodLayout(page);

  await test('ring');
  await expect(page.locator('.tab[data-test-glow]')).toHaveText('Ring');

  // Dieser Knopf ließ das Spiel in 0.6.32 abstürzen.
  await test('melt');
  await strip.getByRole('button', { name: 'Großschmelze aufladen' }).click();
  await expect(strip).toBeVisible();

  // Was den Spielstand umbaut, fragt erst nach.
  await test('pack');
  await strip.getByRole('button', { name: 'Rudel sammelt sich' }).click();
  await expect(strip.getByRole('button', { name: 'Wirklich? Rudel sammelt sich' })).toBeVisible();
});

test('Testliste: springt zu einem Nest, bei dem der Gegenschlag geht', async ({ page }) => {
  await useOwnList(page);
  const { save } = raidingAurora(Date.now());
  await page.addInitScript((text) => localStorage.getItem('frontline-helion-save') ?? localStorage.setItem('frontline-helion-save', text), save);
  await page.goto('/?dev=1');
  await page.getByRole('button', { name: /^Testliste/ }).click();
  await page.getByRole('button', { name: 'Punkt 6 im Spiel testen' }).click();
  await page.getByRole('button', { name: 'Zum Nest' }).click();
  // Das Nest steht in der Bildmitte.
  await page.waitForTimeout(300);
  const { x, y } = await page.evaluate(() => { const c = window.__karte.camera(); return window.__karte.show(c.x, c.y); });
  await page.mouse.click(x, y);
  await expect(page.getByRole('dialog', { name: 'Nest' }).getByRole('button', { name: /^Gegenschlag ·/ })).toHaveAttribute('data-test-glow', '');
});

test('Probekolonie Ferron: starten, Schwarm ansehen, zurück, die eigene Basis bleibt', async ({ page }) => {
  await page.goto('/?dev=1');
  const press = (name) => page.evaluate((n) => [...document.querySelectorAll('.dev-chips .button-grid button')].find((b) => b.textContent.trim() === n).click(), name);
  const own = () => page.evaluate(() => JSON.parse(localStorage.getItem('frontline-helion-save')).base.buildings);
  const before = await own();
  await press('Probekolonie Ferron starten');
  await expect(page.locator('.trial-banner')).toBeVisible();
  await expect(page.getByTestId('res-food')).toHaveCount(0);
  await page.getByRole('button', { name: 'Drohnen: 4' }).click();
  await expect(page.getByTestId('drones')).toHaveText('4 / 10');
  await page.reload();
  await expect(page.locator('.trial-banner')).toBeVisible();
  await press('Zurück zur eigenen Basis');
  await expect(page.locator('.trial-banner')).toHaveCount(0);
  expect(await own()).toEqual(before);
});
