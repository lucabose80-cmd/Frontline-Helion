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
 *   go(Ziel, Text) springt auf der Karte dorthin: 'home', 'raider' (Nest für den Gegenschlag),
 *   'roadTower' (der erste Straßenturm) oder ein Gebäudetyp.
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
    version: '0.6.77',
    title: 'Boss plant beim Bauen um',
    points: [
      {
        id: 'boss-way-2',
        text: 'Straße quer über den Trampelpfad des Bosses bauen: Führt der Pfad schon beim Bauen außen herum, und bleibt er danach dabei?',
        steps: [dev('Alles aufdecken'), dev('Alles in Sicht'), dev('Zum nächsten Boss'), dev('Boss wecken')],
      },
    ],
  },
  {
    version: '0.6.78',
    title: 'Probekolonie Ferron, Nachbesserung',
    points: [
      {
        id: 'swarm-more-sites',
        text: 'Ist jetzt klar, dass mehr Drohnen mehr Neubauten gleichzeitig erlauben? Steht unten am Knopf und im Baumenü. „+10 Drohnen“ zum Vergleichen.',
        steps: [dev('Probekolonie Ferron starten'), dev('+10 Drohnen')],
      },
      {
        id: 'swarm-reach-2',
        text: 'Baumenü und beim Platzieren großer Sachen oder beim Versetzen: Ist die Regel zu den orangen Feldern jetzt verständlich?',
        steps: [dev('Probekolonie Ferron starten')],
      },
      {
        id: 'swarm-hatch',
        text: 'Am Drohnenstock: Wächst der Kokon im Eingang, und sieht man die neue Drohne schlüpfen? „+10 Drohnen“ zeigt das Schlüpfen sofort.',
        steps: [dev('Probekolonie Ferron starten'), go('hive', 'Zum Drohnenstock'), dev('+10 Drohnen')],
      },
    ],
  },
];
