import { describe, expect, it } from 'vitest';
import { freshNote, numbered, testReport } from '../../src/components/testReport.js';
import { TEST_LIST } from '../../src/testList.js';
import { CHANGELOG } from '../../src/version.js';

describe('Testliste', () => {
  const points = numbered(TEST_LIST);

  it('hat eindeutige ids, bekannte Versionen und kurze Texte', () => {
    expect(new Set(points.map((p) => p.id)).size).toBe(points.length);
    const versions = CHANGELOG.map((c) => c.version);
    for (const p of points) {
      expect(versions).toContain(p.version);
      expect(p.text.length, p.id).toBeLessThanOrEqual(220);
    }
  });
});

describe('Ergebnis zum Kopieren', () => {
  const point = (id) => ({ id, text: `Text ${id}` });
  const points = numbered([
    { version: '1.0', title: 'Boss', points: ['a', 'b', 'c'].map(point) },
    { version: '1.1', title: 'Turm', points: ['d', 'e', 'f'].map(point) },
  ]);

  it('nennt Fehler im Wortlaut mit Notiz und fasst den Rest zusammen', () => {
    const marks = { a: { status: 'ok' }, b: { status: 'ok' }, c: { status: 'ok', note: 'schön' }, e: { status: 'bad', note: ' zu klein ' }, f: { status: null } };
    expect(testReport(points, { marks, general: 'Läuft gut' }, '1.1')).toBe(
      [
        'Testergebnis Frontline Helion 1.1: 3 passen, 1 passen nicht, 2 offen (von 6)',
        'Passt nicht:\n5. (1.1, Turm) Text e\n   Notiz: zu klein',
        'Weitere Notizen:\n3. (1.0, Boss) Text c\n   Notiz: schön',
        'Allgemein: Läuft gut',
        'Passt: 1–3',
        'Noch offen: 4, 6',
      ].join('\n\n'),
    );
  });

  it('lässt leere Abschnitte weg', () => {
    expect(testReport(points, { marks: {}, general: '' }, '1.1')).toBe(
      'Testergebnis Frontline Helion 1.1: 0 passen, 0 passen nicht, 6 offen (von 6)\n\nNoch offen: 1–6',
    );
  });
});

describe('Allgemeine Notiz', () => {
  it('bleibt in derselben Version und verschwindet mit der nächsten', () => {
    const data = { general: 'alt', generalFor: '1.1', marks: {} };
    expect(freshNote(data, '1.1').general).toBe('alt');
    expect(freshNote(data, '1.2').general).toBe('');
    // Stände von vorher kennen keine Version.
    expect(freshNote({ general: 'alt' }, '1.2').general).toBe('');
  });
});
