import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION, CHANGELOG } from '../../src/version.js';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

describe('Version', () => {
  it('ist in package.json, APP_VERSION und oben im CHANGELOG gleich', () => {
    expect(APP_VERSION).toBe(JSON.parse(read('package.json')).version);
    expect(CHANGELOG[0].version).toBe(APP_VERSION);
  });
});

describe('Spiellogik in src/game', () => {
  const files = readdirSync(new URL('src/game/', root), { recursive: true }).filter((f) => /\.jsx?$/.test(f));

  it.each(files)('%s bleibt deterministisch und frei von React und Firebase', (file) => {
    const code = read(`src/game/${file}`).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    expect(code).not.toMatch(/Math\.(random|pow)\b|\*\*|Date\.now|new Date\(\)/);
    expect(code).not.toMatch(/from\s+['"](react|firebase|@firebase)/);
    expect(code).not.toMatch(/from\s+['"]\.\.\/(components|render|online)/);
  });
});
