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
    version: '0.6.60',
    title: 'Licht und Power-Modus',
    points: [
      {
        id: 'light-dusk',
        text: '„Aurora“, „Alle Effekte ansehen“: Ist in der Dämmerung alles gut lesbar? Leuchten Fenster, Laternen und Kristalle? Mit „Ohne Licht“ vergleichen und danach wieder ausschalten.',
        warn: '„Alle Effekte ansehen“ hebt wenn nötig den Kern, baut Gebäude um und setzt die Lager.',
        steps: [dev('Aurora'), dev('Alle Effekte ansehen', { risky: true }), go('home', 'Zur Basis'), dev('Ohne Licht')],
      },
      {
        id: 'light-factions',
        text: '„Ferron“, „Vanta“, „Kael“ durchschalten: Leuchtet jede Fraktion anders (Waben, zerfranste Flecken, eckige Flutlichter) und passt das zu ihr?',
        steps: [dev('Ferron'), go('home', 'Zur Basis'), dev('Vanta'), dev('Kael')],
      },
      {
        id: 'light-ignite',
        text: '„Alle Effekte ansehen“, „Spule voll laden“, zünden: Wird es kurz dunkel und fährt die Basis dann mit der Welle hoch, heller und pulsierend?',
        warn: '„Alle Effekte ansehen“ hebt wenn nötig den Kern, baut Gebäude um und setzt die Lager.',
        steps: [dev('Alle Effekte ansehen', { risky: true }), dev('Zündung beenden'), dev('Spule voll laden'), go('home', 'Zur Basis')],
        tap: ['Spule zünden'],
      },
      {
        id: 'light-hunger',
        text: '„Energie leer“: Gehen bei Gebäuden ohne Strom die Lichter aus, und sieht man so, was versorgt werden muss?',
        steps: [dev('Energie leer'), go('home', 'Zur Basis')],
      },
      {
        id: 'light-speed',
        text: 'Auf dem Pixel: „Bildrate anzeigen“, wischen und zoomen, dann mit „Ohne Licht“ vergleichen. Schreib beide Zahlen in die Notiz. Ruckelt es im normalen Spiel?',
        steps: [dev('Bildrate anzeigen'), go('home', 'Zur Basis'), dev('Ohne Licht')],
      },
    ],
  },
];
