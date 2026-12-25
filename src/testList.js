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
        id: 'guard-demo',
        text: '„Kampf vorführen“ je Fraktion: Greift jede auf ihre eigene Art an, und halten die Wachen ihre Waffe richtig?',
        steps: [go('home', 'Zur Basis'), dev('Aurora'), dev('Kampf vorführen'), dev('Ferron'), dev('Kampf vorführen'), dev('Vanta'), dev('Kampf vorführen'), dev('Kael'), dev('Kampf vorführen')],
      },
    ],
  },
  {
    version: '0.6.65',
    title: 'Neue Türme',
    points: [
      {
        id: 'base-towers',
        text: 'Plasmatürme nah ansehen, je Fraktion: Passen sie jetzt zu Figuren und Gebäuden? Auch beschädigt und im Kampf, wenn sie sich drehen.',
        steps: [dev('Türme sofort'), go('plasma', 'Zum Plasmaturm'), dev('Aurora'), dev('Ferron'), dev('Vanta'), dev('Kael'), dev('Alles: nächstes Aussehen'), dev('Alles beschädigen'), dev('Basisangriff ansehen')],
      },
    ],
  },
  {
    version: '0.6.66',
    title: 'Große Türme (2 × 2) in der Hauptbasis',
    points: [
      {
        id: 'big-towers-look',
        text: 'Große Türme je Fraktion nah ansehen: Wirken sie mächtig und aus einem Guss mit Wachstube und Figuren? Auch nächstes Aussehen, beschädigt und Stromausfall.',
        steps: [dev('Türme sofort'), go('plasma', 'Zum Plasmaturm'), dev('Aurora'), dev('Ferron'), dev('Vanta'), dev('Kael'), dev('Alles: nächstes Aussehen'), dev('Alles beschädigen'), dev('Stromausfall')],
      },
      {
        id: 'big-towers-fight',
        text: 'Basisangriff: Drehen sich die großen Köpfe sauber, sitzen Schüsse, Rauch und Balken richtig, und ist die Abwehr spürbar stark genug?',
        steps: [dev('Alles reparieren'), dev('Türme sofort'), dev('Basisangriff ansehen'), dev('Horde auf Basis ansehen')],
      },
      {
        id: 'big-towers-old',
        text: '„Alte Türme laden“ (setzt kleine Türme und lädt sie wie einen alten Stand): Wird daraus je drei ein großer, stimmt der Hinweis mit der Erstattung?',
        steps: [dev('Alte Türme laden', { risky: true }), go('plasma', 'Zum Plasmaturm')],
        warn: '„Alte Türme laden“ ersetzt deine Plasmatürme.',
      },
      {
        id: 'big-towers-place',
        text: 'Einen Turm bauen oder versetzen, auch in voller Basis: Findest du Platz, und verdeckt der Turm nichts Wichtiges dahinter?',
        steps: [go('home', 'Zur Basis')],
      },
    ],
  },
];
