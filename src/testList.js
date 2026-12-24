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
    ],
  },
  {
    version: '0.6.36',
    title: 'Boss und Rudel',
    points: [
      {
        id: 'boss-poison',
        text: '„Sonde zum Boss“ und gleich hinsehen: Er speit Gift auf die Sonde statt eines Lasers. Passt das zu einem Alien, wirkt er bedrohlich?',
        warn: 'Die Sonde geht dabei verloren.',
        steps: [dev('Sonde zum Boss')],
      },
      {
        id: 'boss-wake',
        text: '„Boss wecken“: Er läuft sofort los, falls er schlief. Im Schlaf lässt er Sonden jetzt in Ruhe. Findest du das gut?',
        steps: [dev('Boss wecken')],
      },
      {
        id: 'nest-hatch',
        text: '„Rudel sammelt sich“ und gut zwei Minuten am Nest bleiben: Kriechen die Tiere einzeln aus dem Nest statt plötzlich dazustehen?',
        warn: 'Hebt deinen Kern auf mindestens Stufe 5 und löst einen echten Angriff auf deine Basis aus.',
        steps: [dev('Rudel sammelt sich', { risky: true })],
      },
      {
        id: 'nest-same-pack',
        text: 'Weiter zusehen: Laufen dann genau diese Tiere in derselben Größe los und greifen deine Basis an? Vier bleiben als Bewohner am Nest.',
        steps: [go('home', 'Zur Hauptbasis')],
      },
    ],
  },
  {
    version: '0.6.37',
    title: 'Fraktionen',
    points: [
      {
        id: 'vanta-look',
        text: '„Horde zum Ansehen“ mit „Vanta“: Gefällt dir der neue Straßenturm? Er steht geschlossen da und klappt zum Angriff auf, dann sieht man sein Auge.',
        steps: [dev('Vanta'), dev('Horde zum Ansehen')],
        tap: REPLAY,
      },
      {
        id: 'vanta-attack',
        text: 'Im selben Rückblick: Ein Riss läuft zur Horde, dann brechen große Dornen heraus. Beim zweiten Schlag reißen Krallen von hinten. Eindrucksvoll genug, auch ohne Zahlen?',
        steps: [dev('Vanta'), dev('Horde zum Ansehen')],
        tap: REPLAY,
      },
      {
        id: 'merge-clear-2',
        text: 'Arkologie, Großschmelze und Plasmakraftwerk bei jeder Fraktion antippen: Versteht man am gelben Streifen, was sie dort Besonderes können?',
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
        id: 'sortie-home',
        text: 'Mit „Aurora“ das Nest in der Bildmitte antippen, es greift deine Hauptbasis an: Auch dort gibt es jetzt den Gegenschlag. Bei Nestern, die dich nicht angreifen, steht der Grund.',
        warn: '„Gegenschlag bereit“ stellt wenn nötig Türme und eine Wachstube hin und hebt den Kern auf mindestens Stufe 5.',
        steps: [dev('Aurora'), dev('Gegenschlag bereit', { risky: true }), go('raider', 'Zum Nest')],
        tap: ['Gegenschlag'],
      },
    ],
  },
  {
    version: '0.6.38',
    title: 'Neue Gegner',
    points: [
      {
        id: 'beasts-insects',
        text: '„Zum Insekten-Nest“: Sind die vier Insekten so schön gezeichnet wie das Nest, und erkennt man vier verschiedene Formen?',
        warn: 'Deckt die Karte dort auf.',
        steps: [dev('Zum Insekten-Nest')],
      },
      {
        id: 'beasts-hide',
        text: '„Zum Bestien-Nest“: Passen die vier roten Bestien zum Boss, und erkennt man vier verschiedene Formen?',
        warn: 'Deckt die Karte dort auf.',
        steps: [dev('Zum Bestien-Nest')],
      },
      {
        id: 'beasts-horde',
        text: '„Horde auf Basis ansehen“ und den Rückblick abspielen: Greifen verschiedene Formen an, mit einem größeren Anführer vorn? Laufen sie mit genug Abstand?',
        warn: '„Türme sofort“ hebt deinen Kern auf mindestens Stufe 5 und stellt Türme und eine Wachstube hin.',
        steps: [dev('Türme sofort', { risky: true }), dev('Horde auf Basis ansehen')],
        tap: REPLAY,
      },
    ],
  },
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
    version: '0.6.41',
    title: 'Neuer Boden',
    points: [
      {
        id: 'ground-look',
        text: 'Über die Karte wischen: Gefallen dir Erde, Seen, Felsen und Kristalle? Mit „Alter Boden“ kannst du vergleichen, nochmal drücken schaltet zurück.',
        steps: [dev('Alles aufdecken'), dev('Alter Boden'), dev('Alter Boden', { off: true, label: 'Neuer Boden' })],
      },
      {
        id: 'ground-plates',
        text: 'Bodenplatten: Erkennt man bei jeder Fraktion, wo man bauen kann, und heben sich Gebäude und Figuren gut ab?',
        steps: ['Aurora', 'Ferron', 'Vanta', 'Kael'].map((name) => dev(name)),
      },
      {
        id: 'ground-border',
        text: 'Am Rand der Basis entlangwischen: Wird dort noch etwas abgeschnitten? Erkennst du die Ruinen (Mauerreste) und die grünen Sträucher?',
        steps: [go('home', 'Zur Basis')],
      },
      {
        id: 'ground-far',
        text: 'Weit herauszoomen und wieder hinein, dann schnell wischen: Läuft es auf deinem Handy flüssig? Kurz darf der Boden grob sein, dann wird er fein. Passt er auch im Ring-Tab?',
        steps: [dev('Alles aufdecken')],
      },
    ],
  },
];
