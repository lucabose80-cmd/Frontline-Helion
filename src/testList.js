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

export const TEST_LIST = [
  {
    version: '0.6.31',
    title: 'Boss',
    points: [
      {
        id: 'boss-trail',
        text: 'Seinen Spuren folgen: Erkennt man den Weg? Findest du seinen Bau, eine Höhle mit Knochen davor?',
        steps: [dev('Zum nächsten Boss')],
      },
      {
        id: 'boss-sheet',
        text: 'Den Boss antippen: Steht da, ob er schläft oder läuft, und wie lange noch?',
        steps: [dev('Zum nächsten Boss')],
      },
      {
        id: 'boss-last-seen',
        text: '„Alles in Sicht“ ausschalten: Steht er jetzt blass da, mit „gesehen vor …“, und bleibt dort stehen?',
        steps: [dev('Zum nächsten Boss'), dev('Alles in Sicht', { off: true, label: '„Alles in Sicht“ aus' })],
      },
    ],
  },
  {
    version: '0.6.35',
    title: 'Testliste',
    points: [
      { id: 'strip-clean', text: 'Mehrere Punkte mit „Passt nicht“ und Notiz durchgehen: Bleibt immer nur eine Zeile mit Schritten stehen und leuchtet alles ruhig?' },
      {
        id: 'sortie-2',
        text: '„Zum Nest“ springt jetzt zu einem Nest, bei dem der Gegenschlag geht. Das Nest in der Bildmitte antippen: Ist der Knopf „Gegenschlag“ da, und wird der nächste Überfall schwächer?',
        warn: '„Türme sofort“ hebt deinen Kern auf mindestens Stufe 5 und stellt Türme und eine Wachstube hin.',
        steps: [dev('Aurora'), dev('Türme sofort'), dev('Gegenschlag bereit'), go('raider', 'Zum Nest')],
        tap: ['Gegenschlag'],
      },
    ],
  },
];
