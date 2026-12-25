/**
 * Testliste im Test-Modus: alles, was der User noch nicht abgenommen hat, älteste Version zuerst.
 *
 * Pflege bei jeder Version:
 * - Neue Punkte unten anhängen, mit den genauen Knopfnamen aus dem Test-Modus und höchstens 220 Zeichen.
 * - Gemeldete Punkte löschen, sobald der User sein Ergebnis geschickt hat. Was nicht passte, kommt mit neuer id wieder hinein, wenn es behoben ist.
 * - Eine id nie für etwas anderes wiederverwenden: Daran hängen Haken und Notizen im Browser des Users.
 * - warn steht dort, wo ein Knopf am Spielstand etwas verändert, das nicht zurückgeht.
 * - steps sind die Knöpfe in der Leiste, der nächste leuchtet:
 *   dev(Name) drückt den Knopf aus dem Test-Modus. unless: entfällt, sobald dieses Gebäude fertig steht.
 *   off: nur ausschalten. risky: fragt vorher nach.
 *   go(Ziel, Text) springt auf der Karte dorthin: 'home', 'raider' (Nest für den Gegenschlag) oder ein Gebäudetyp.
 * - tap nennt, was danach im Spiel leuchtet: Anfang der Beschriftung oder ein CSS-Selektor mit . oder [.
 */
export const dev = (name, more) => ({ dev: name, ...more });
export const go = (target, label) => ({ go: target, label });
export const parts = (name, type) => dev(name, { unless: type, label: `${name}: Teile hinstellen`, risky: true });
export const REPLAY = ['.map__notice', 'Rückblick abspielen'];
export const PROBE = ['Sonde', 'Losfliegen', 'Abwerfen'];
export const PARTS_WARN = '„Teile hinstellen“ hebt wenn nötig den Kern und kann einzelne Gebäude ersetzen.';

export const TEST_LIST = [
  {
    version: '0.6.57',
    title: 'Graben, Ruckeln und Boden unter Gebäuden',
    points: [
      {
        id: 'moat-gap',
        text: '„Wassergraben“, „Horde auf Basis ansehen“, abspielen: Gehen die Tiere ohne Flügel bis zum Schluss durch die Lücke, nie durchs Wasser?',
        warn: '„Wassergraben“ setzt das Gelände zurück, legt Wasser um deine Gebäude und reißt die Plasmatürme ab. „Gelände zurücksetzen“ nimmt das Wasser wieder weg.',
        steps: [dev('Wassergraben', { risky: true }), dev('Horde auf Basis ansehen'), go('home', 'Zur Basis')],
        tap: REPLAY,
      },
      {
        id: 'horde-smooth',
        text: 'Beim Abspielen der Horde: Läuft es auf deinem Handy jetzt flüssig, auch wenn sie in der Basis angreift?',
        steps: [dev('Horde auf Basis ansehen'), go('home', 'Zur Basis')],
        tap: REPLAY,
      },
      {
        id: 'no-plate',
        text: 'Mit „Vanta“ und „Aurora“ je „Alle Effekte ansehen“: Stehen die Gebäude jetzt auf dem Boden, ohne aufgesetzt zu wirken?',
        warn: '„Alle Effekte ansehen“ hebt wenn nötig den Kern, baut Gebäude um und setzt die Lager.',
        steps: [dev('Vanta'), dev('Alle Effekte ansehen', { risky: true }), dev('Aurora'), go('home', 'Zur Basis')],
      },
    ],
  },
];
