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
    version: '0.6.49',
    title: 'Neue Türme und Bauten',
    points: [
      {
        id: 'towers-new',
        text: 'Den Rückblick mit „Aurora“, „Ferron“ und „Kael“ ansehen: Gefallen dir die neuen Türme und ihre Angriffe, und sind sie so aufwendig wie der von Vanta?',
        steps: [dev('Aurora'), dev('Ferron'), dev('Kael'), dev('Überfall zum Ansehen')],
        tap: REPLAY,
      },
      {
        id: 'buildings-fine',
        text: 'Deine Basis ansehen und „Einfache Bauten“ an- und ausschalten: Sind die Gebäude mit Fundament und Schatten schöner, und passen sie zum Boden?',
        steps: [dev('Einfache Bauten'), go('home', 'Zur Basis')],
      },
      {
        id: 'base-wall',
        text: 'Mauer und Tore um Basis und Außenposten bei allen vier Fraktionen: Passt sie zur Fraktion, und wird nirgends etwas komisch abgeschnitten?',
        steps: [dev('Aurora'), dev('Ferron'), dev('Vanta'), dev('Kael'), go('home', 'Zur Basis')],
      },
      {
        id: 'build-sites',
        text: 'Etwas bauen oder ausbauen und hinsehen: Baut jede Fraktion sichtbar anders (Lichtstrahlen, Drohnen, Nebel, Kran)?',
        steps: [go('home', 'Zur Basis')],
      },
      {
        id: 'damage-fine',
        text: 'Beschädigte Gebäude, Türme und Straßen ansehen: Erkennt man die Schadensstufen auf den neuen Bildern noch gut?',
      },
    ],
  },
  {
    version: '0.6.50',
    title: 'Effekte und Gelände',
    points: [
      {
        id: 'effects-merged',
        text: '„Alle Effekte ansehen“ mit allen vier Fraktionen: Sieht man bei jedem Gebäude, dass es läuft oder wirkt, und passt das zur Fraktion?',
        warn: '„Alle Effekte ansehen“ hebt wenn nötig den Kern, baut Gebäude um und setzt die Lager.',
        steps: [dev('Aurora'), dev('Alle Effekte ansehen', { risky: true }), dev('Ferron'), dev('Vanta'), dev('Kael'), go('home', 'Zur Basis')],
      },
      {
        id: 'ignite-wave',
        text: '„Alle Effekte ansehen“, dann unten „Spule zünden“: Sieht man Blitz und Welle vom Kraftwerk, und bleibt sichtbar, was verstärkt wird?',
        warn: '„Alle Effekte ansehen“ hebt wenn nötig den Kern, baut Gebäude um und setzt die Lager.',
        steps: [dev('Alle Effekte ansehen', { risky: true }), go('home', 'Zur Basis')],
        tap: ['.main-action'],
      },
      {
        id: 'arrival-pace',
        text: 'Mit „Vanta“ die Leute öffnen (Knopf mit den Figuren): Steht dort, wie oft jemand einzieht, und wie viel schneller als sonst?',
        warn: '„Alle Effekte ansehen“ hebt wenn nötig den Kern, baut Gebäude um und setzt die Lager.',
        steps: [dev('Vanta'), dev('Alle Effekte ansehen', { risky: true })],
      },
      {
        id: 'ground-tile',
        text: 'Gebäude und Pumpe direkt neben Fels, Kristall und Wasser: Sieht es jetzt sauber aus, ohne abgeschnittene Steine oder Wasser auf dem Bauplatz?',
        steps: [go('home', 'Zur Basis')],
      },
    ],
  },
];
