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
    version: '0.6.63',
    title: 'Neue Figuren',
    points: [
      {
        id: 'figures-walk',
        text: 'Nah an die Basis zoomen, alle vier Fraktionen: Gefallen die neuen Bewohner? Laufen sie flüssig und passen sie zu den Gebäuden?',
        steps: [dev('Aurora'), dev('Ferron'), dev('Vanta'), dev('Kael'), dev('100 Figuren'), go('home', 'Zur Basis')],
      },
      {
        id: 'figures-build',
        text: 'Ein Gebäude bauen und zusehen: Kommt der Trupp mit Helm und Werkzeug, und sieht das Arbeiten gut aus?',
        steps: [go('home', 'Zur Basis')],
      },
      {
        id: 'figures-guard',
        text: 'Wachen ansehen, auch beim Angriff: Halten sie ihre Waffe richtig, und sind sie von den Bewohnern gut zu unterscheiden?',
        warn: '„Türme sofort“ und „Basisangriff ansehen“ heben den Kern und stellen Gebäude in die Basis.',
        steps: [dev('Türme sofort', { risky: true }), dev('Basisangriff ansehen', { risky: true }), go('home', 'Zur Basis')],
      },
      {
        id: 'figures-monsters',
        text: 'Figuren und Monster nebeneinander ansehen: Passen Größe und Feinheit zusammen? Sind die Monster groß genug, aber nicht im Weg?',
        steps: [dev('Kampf vorführen'), dev('Horde zum Ansehen'), go('home', 'Zur Basis')],
      },
      {
        id: 'figures-speed',
        text: 'Mit „100 Figuren“ wischen und zoomen: Ruckelt etwas auf dem Pixel?',
        steps: [dev('100 Figuren'), go('home', 'Zur Basis')],
      },
    ],
  },
];
