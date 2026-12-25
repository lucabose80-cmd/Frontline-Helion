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
    version: '0.6.55',
    title: 'Reaktor-Effekte, Kampf am Nest, Wasser im Weg',
    points: [
      {
        id: 'reactor-factions',
        text: 'Mit allen vier Fraktionen „Alle Effekte ansehen“: Sieht das Kraftwerk bei jeder deutlich anders aus, im Betrieb, beim Laden und nach „Spule zünden“?',
        warn: '„Alle Effekte ansehen“ hebt wenn nötig den Kern, baut Gebäude um und setzt die Lager.',
        steps: [dev('Aurora'), dev('Alle Effekte ansehen', { risky: true }), dev('Ferron'), dev('Vanta'), dev('Kael'), go('home', 'Zur Basis')],
        tap: ['.main-action'],
      },
      {
        id: 'sortie-fight',
        text: '„Gegenschlag“ am Nest, dann „Wache ist am Nest“: Greifen die Wachen wirklich an, bewegen sie sich und fallen die Tiere?',
        warn: '„Gegenschlag bereit“ hebt deinen Kern auf mindestens Stufe 5 und stellt Türme und eine Wachstube hin.',
        steps: [dev('Aurora'), dev('Gegenschlag bereit', { risky: true }), go('raider', 'Zum Nest'), dev('Wache ist am Nest')],
        tap: ['Gegenschlag'],
      },
      {
        id: 'moat-walk',
        text: '„Wassergraben“, „Horde auf Basis ansehen“, abspielen: Gehen Tiere ohne Flügel, Arbeiter und Wachen durch die Lücke statt durchs Wasser?',
        warn: '„Wassergraben“ legt Wasser um deine Gebäude und reißt die Plasmatürme ab. „Gelände zurücksetzen“ nimmt das Wasser wieder weg.',
        steps: [dev('Wassergraben', { risky: true }), dev('Horde auf Basis ansehen'), go('home', 'Zur Basis')],
        tap: REPLAY,
      },
    ],
  },
];
