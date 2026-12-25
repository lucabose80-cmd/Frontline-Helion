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
    version: '0.6.67',
    title: 'Kael: Kanonenfeuer',
    points: [
      {
        id: 'kael-cannon',
        text: 'Kael im Basisangriff: Passen die Leuchtspuren jetzt zum Doppelrohr, kommen sie aus den Mündungen, und wirkt der Turm schwer genug?',
        steps: [dev('Türme sofort'), go('plasma', 'Zum Plasmaturm'), dev('Kael'), dev('Basisangriff ansehen'), dev('Horde auf Basis ansehen')],
      },
    ],
  },
  {
    version: '0.6.68',
    title: 'Neuer Boss und neue Nester',
    points: [
      {
        id: 'boss-art',
        text: 'Boss: Passt er zu Figuren und Türmen? Sieh ihn schlafend und laufend an, nah und weit herausgezoomt.',
        steps: [dev('Alles aufdecken'), dev('Alles in Sicht'), dev('Zum nächsten Boss'), dev('Boss wecken')],
      },
      {
        id: 'nest-art',
        text: 'Nester: Wirken Insekten- und Bestiennest aus dem Boden gewachsen und nicht aufgeklebt? Sind sie auch weit herausgezoomt erkennbar?',
        steps: [dev('Alles aufdecken'), dev('Alles in Sicht'), dev('Zum nächsten Nest')],
      },
    ],
  },
];
