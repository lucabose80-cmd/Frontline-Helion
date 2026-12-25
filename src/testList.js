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
    version: '0.6.64',
    title: 'Kael, ruhige Wachen, Kampf vorführen',
    points: [
      {
        id: 'kael-shape',
        text: 'Kael nah ansehen, dann Aurora: Sind die beiden jetzt auf einen Blick verschieden? Gefällt dir Kael?',
        steps: [dev('Kael'), dev('100 Figuren'), go('home', 'Zur Basis'), dev('Aurora')],
      },
      {
        id: 'guard-demo',
        text: '„Kampf vorführen“ je Fraktion: Greift jede auf ihre eigene Art an, und halten die Wachen ihre Waffe richtig?',
        steps: [go('home', 'Zur Basis'), dev('Aurora'), dev('Kampf vorführen'), dev('Ferron'), dev('Kampf vorführen'), dev('Vanta'), dev('Kampf vorführen'), dev('Kael'), dev('Kampf vorführen')],
      },
      {
        id: 'guard-steady',
        text: 'Wachen bei einem Überfall beobachten: Laufen sie ohne Vor- und Zurückspringen hin, bleiben beim Kämpfen ruhig und gehen wieder heim?',
        warn: '„Außenposten sofort“ und „Überfall zum Ansehen“ bauen draußen und heben den Kern.',
        steps: [dev('Außenposten sofort', { risky: true }), dev('Wachen sofort'), dev('Überfall zum Ansehen', { risky: true })],
      },
    ],
  },
];
