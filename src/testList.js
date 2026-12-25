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
const PARTS_WARN = '„Teile hinstellen“ hebt wenn nötig den Kern und kann einzelne Gebäude ersetzen.';

export const TEST_LIST = [
  {
    version: '0.6.39',
    title: 'Wachen',
    points: [
      {
        id: 'beat-choose',
        text: 'Wachstube antippen, dann auf „Streife“ und eine Straße wählen: Nichts flimmert oder hängt. Nach „Wachen sofort“ laufen die zwei Wachen genau diese Straße ab.',
        warn: '„Versorgungskette“ ersetzt alles, was du draußen gebaut hast.',
        steps: [dev('Aurora'), dev('Alles aufdecken'), dev('Versorgungskette', { risky: true }), dev('Überfall zum Ansehen'), go('guard', 'Zur Wachstube'), dev('Wachen sofort')],
        tap: ['Streife', '[aria-label="Streife wählen"] button'],
      },
      {
        id: 'beat-ferron',
        text: 'Ferrons Drohnen starten nicht in einer Wachstube, sondern im Schwarmknoten in der Mitte des Außenpostens. Ihn antippen, dann „Streife“ und eine andere Straße: Nach „Wachen sofort“ fliegen sie dort.',
        steps: [dev('Ferron'), go('command', 'Zum Schwarmknoten'), dev('Wachen sofort')],
        tap: ['Streife', '[aria-label="Streife wählen"] button'],
      },
      {
        id: 'guard-shots',
        text: '„Basisangriff ansehen“ mit „Aurora“ und „Ferron“: Vorher zeigt die Waffe der Wachen nach unten, im Kampf auf den Gegner. Man sieht einzelne gerade Schüsse und keine Peitschen mehr.',
        warn: '„Türme sofort“ hebt deinen Kern auf mindestens Stufe 5 und stellt Türme und eine Wachstube hin.',
        steps: [dev('Türme sofort', { risky: true }), ...['Aurora', 'Ferron'].flatMap((name) => [dev(name), dev('Basisangriff ansehen')])],
        tap: REPLAY,
      },
    ],
  },
  {
    version: '0.6.43',
    title: 'Nester',
    points: [
      {
        id: 'nests-two-kinds',
        text: '„Zum Insekten-Nest“, dann „Zum Bestien-Nest“: Erkennst du auf einen Blick, wer dort brütet? Passen die neuen Nester zum Boden und zu den Tieren?',
        warn: 'Deckt die Karte dort auf.',
        steps: [dev('Zum Insekten-Nest'), dev('Zum Bestien-Nest')],
      },
    ],
  },
  {
    version: '0.6.44',
    title: 'Kombi-Gebäude',
    points: [
      {
        id: 'merge-unique',
        text: 'Arkologie, Großschmelze und Plasmakraftwerk bei jeder Fraktion antippen: Hat jetzt jede ihre eigene Wirkung, keine doppelt, und passt sie zu ihr?',
        warn: PARTS_WARN,
        steps: [
          parts('Arkologie', 'arcology'), go('arcology', 'Zur Arkologie'), dev('Bau sofort fertig', { unless: 'arcology' }),
          parts('Großschmelze', 'megasmelter'), go('megasmelter', 'Zur Großschmelze'), dev('Bau sofort fertig', { unless: 'megasmelter' }),
          parts('Plasmakraftwerk', 'plasmaplant'), go('plasmaplant', 'Zum Plasmakraftwerk'), dev('Bau sofort fertig', { unless: 'plasmaplant' }),
          dev('Aurora'), dev('Ferron'), dev('Vanta'), dev('Kael'),
        ],
        tap: ['.merge__go'],
      },
      {
        id: 'merge-surge',
        text: 'Mit „Aurora“ das Plasmakraftwerk antippen und zünden: Versteht man, dass deine Basis dann stärker kämpft? Würdest du die Zündung für einen Angriff aufheben?',
        warn: PARTS_WARN,
        steps: [
          dev('Aurora'), parts('Plasmakraftwerk', 'plasmaplant'), go('plasmaplant', 'Zum Plasmakraftwerk'), dev('Bau sofort fertig', { unless: 'plasmaplant' }),
          dev('Zündung beenden'), dev('Spule voll laden'),
        ],
        tap: ['.merge__go', 'Zünden'],
      },
    ],
  },
  {
    version: '0.6.45',
    title: 'Boden, Feinschliff',
    points: [
      {
        id: 'ground-under',
        text: 'Einen Kristallbohrer auf Kristall oder Fels bauen: Sieht er jetzt sauber aus, ohne dass etwas unter ihm hervorragt? Auch Straßen über Felsen ansehen.',
        steps: [go('home', 'Zur Basis'), dev('Bau sofort fertig')],
      },
      {
        id: 'ground-green',
        text: 'Über die Karte wischen: Passen die Sträucher jetzt farblich zum Boden?',
        steps: [dev('Alles aufdecken')],
      },
    ],
  },
  {
    version: '0.6.46',
    title: 'Horden',
    points: [
      {
        id: 'horde-many',
        text: '„Horde auf Basis ansehen“ und den Rückblick abspielen: Fühlt es sich mit 30 Tieren nach einer Horde an? Läuft es auf deinem Handy flüssig?',
        warn: '„Türme sofort“ hebt deinen Kern auf mindestens Stufe 5 und stellt Türme und eine Wachstube hin.',
        steps: [dev('Türme sofort', { risky: true }), dev('Horde auf Basis ansehen')],
        tap: REPLAY,
      },
      {
        id: 'horde-special',
        text: 'Im selben Rückblick: Erkennst du hinter dem Anführer die vier großen besonderen Gegner, und wirken sie gefährlicher als die übrigen?',
        steps: [dev('Horde auf Basis ansehen')],
        tap: REPLAY,
      },
      {
        id: 'nest-all-leave',
        text: '„Horde sammelt sich“ und gut zwei Minuten am Nest bleiben: Ziehen alle Tiere los, auch die Bewohner, und ist das Nest danach leer?',
        warn: 'Hebt deinen Kern auf mindestens Stufe 5 und löst einen echten Angriff auf deine Basis aus.',
        steps: [dev('Horde sammelt sich', { risky: true })],
      },
      {
        id: 'nest-weak',
        text: '„Nest gerade leer“ und das Nest antippen: Steht da, dass es leer ist und wann es wieder voll ist? Mit „Aurora“ trifft der Gegenschlag so lange härter.',
        warn: 'Hebt deinen Kern auf mindestens Stufe 5.',
        steps: [dev('Aurora'), dev('Nest gerade leer', { risky: true })],
      },
    ],
  },
  {
    version: '0.6.47',
    title: 'Wachen der Hauptbasis',
    points: [
      {
        id: 'home-guards-stay',
        text: '„Horde auf Basis ansehen“ mit „Aurora“ und den Rückblick abspielen: Laufen die Wachen der Horde entgegen und schießen, bis der Angriff vorbei ist?',
        warn: '„Türme sofort“ hebt deinen Kern auf mindestens Stufe 5 und stellt Türme und eine Wachstube hin.',
        steps: [dev('Aurora'), dev('Türme sofort', { risky: true }), dev('Horde auf Basis ansehen')],
        tap: REPLAY,
      },
    ],
  },
  {
    version: '0.6.48',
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
];
