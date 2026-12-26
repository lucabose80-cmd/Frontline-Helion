// Nimmt die Testbilder als GIF und als Standbild-Folge auf. node tools/art/bauproben/aufnehmen.mjs <ziel> [url]
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [target, url = 'http://localhost:5199/tools/art/bauproben/'] = process.argv.slice(2);
mkdirSync(target, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await page.goto(url);
await page.waitForFunction(() => window.ready);
for (const look of ['aurora', 'ferron', 'vanta', 'kael']) {
  const dir = join(tmpdir(), `bau-${look}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir);
  const frames = await page.evaluate(() => window.FRAMES);
  for (let n = 0; n < frames; n++) {
    const data = await page.evaluate(([l, i]) => window.paint(l, i), [look, n]);
    writeFileSync(join(dir, `${String(n).padStart(3, '0')}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '12', '-i', join(dir, '%03d.jpg'), '-vf', 'scale=640:-1:flags=neighbor,split[a][b];[a]palettegen=max_colors=192:stats_mode=full[p];[b][p]paletteuse=dither=none', join(target, `${look}.gif`)]);
  console.log(look);
}
await browser.close();
