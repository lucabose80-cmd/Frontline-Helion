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
  {
    version: '0.6.69',
    title: 'Neue Turmangriffe',
    points: [
      {
        id: 'shots-base',
        text: 'Hauptbasis: Ferron, Vanta und Kael nacheinander ansehen. Passt jeder Angriff zum Geschütz und ist er so gut wie Auroras Strahl?',
        steps: [dev('Türme sofort'), go('plasma', 'Zum Plasmaturm'), dev('Ferron'), dev('Basisangriff ansehen'), dev('Vanta'), dev('Basisangriff ansehen'), dev('Kael'), dev('Horde auf Basis ansehen')],
      },
      {
        id: 'shots-road',
        text: 'Außenposten und Straßenturm: dasselbe für alle drei. Bei Ferron, Vanta und Kael passend zu Drohnennest, Lauerposten und Wachbunker?',
        steps: [dev('Außenposten sofort', { risky: true }), dev('Überfall zum Ansehen', { risky: true }), dev('Ferron'), dev('Vanta'), dev('Kael')],
      },
      {
        id: 'shots-smooth',
        text: 'Läuft es bei einer Horde auf die Basis ohne Ruckeln? Am meisten ist bei Vanta und Ferron los.',
        steps: [dev('Vanta'), dev('Horde auf Basis ansehen'), dev('Ferron'), dev('Horde auf Basis ansehen')],
      },
    ],
  },
  {
    version: '0.6.70',
    title: 'Große Türme im Außenposten',
    points: [
      {
        id: 'post-towers',
        text: 'Außenposten je Fraktion: Sehen die großen Türme gut aus, auch beschädigt und ohne Energie? Schießen sie passend im Überfall?',
        steps: [dev('Außenposten sofort', { risky: true }), dev('Überfall zum Ansehen', { risky: true }), go('turret', 'Zum Turm draußen'), dev('Aurora'), dev('Ferron'), dev('Vanta'), dev('Kael'), dev('Alles beschädigen')],
      },
      {
        id: 'post-towers-old',
        text: '„Alte Türme laden“ setzt kleine Türme und lädt sie wie einen alten Stand: Wird im Außenposten aus je zwei ein großer, stimmt der Hinweis?',
        steps: [dev('Außenposten sofort', { risky: true }), dev('Alte Türme laden', { risky: true }), go('turret', 'Zum Turm draußen')],
        warn: '„Alte Türme laden“ ersetzt deine Türme in Basis und Außenposten.',
      },
    ],
  },
  {
    version: '0.6.71',
    title: 'Große Straßentürme',
    points: [
      {
        id: 'road-towers-big',
        text: 'Straßenturm je Fraktion: Sieht er gut aus, auch beschädigt, und steht er sauber vor Mauern und auf dem Boden?',
        steps: [dev('Außenposten sofort', { risky: true }), dev('Überfall zum Ansehen', { risky: true }), go('roadTower', 'Zum Straßenturm'), dev('Aurora'), dev('Ferron'), dev('Vanta'), dev('Kael'), dev('Alles beschädigen')],
      },
    ],
  },
  {
    version: '0.6.72',
    title: 'Kaels Panzerturm',
    points: [
      {
        id: 'kael-turning',
        text: 'Kael, Straßenturm-Überfall abspielen: Schwenkt die Kanone zum Gegner, kommen die Schüsse aus dem Rohr, steht der Turm ruhig?',
        steps: [dev('Kael'), dev('Straßenturm-Überfall', { risky: true })],
        tap: REPLAY,
      },
      {
        id: 'road-towers-shots-2',
        text: 'Dasselbe für Aurora, Ferron und Vanta: Kommen die Schüsse aus der Waffe?',
        steps: [dev('Aurora'), dev('Straßenturm-Überfall', { risky: true }), dev('Ferron'), dev('Vanta')],
        tap: REPLAY,
      },
    ],
  },
];
