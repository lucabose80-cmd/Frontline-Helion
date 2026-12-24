/**
 * Testliste im Test-Modus: alles, was der User noch nicht abgenommen hat, älteste Version zuerst.
 *
 * Pflege bei jeder Version:
 * - Neue Punkte unten anhängen, mit den genauen Knopfnamen aus dem Test-Modus und höchstens 220 Zeichen.
 * - Abgenommene Punkte löschen. Was nicht passte und behoben ist, kommt mit neuer id wieder hinein.
 * - Eine id nie für etwas anderes wiederverwenden: Daran hängen Haken und Notizen im Browser des Users.
 * - warn steht dort, wo ein Knopf am Spielstand etwas verändert, das nicht zurückgeht.
 * - steps sind die Knöpfe in der Leiste, der nächste leuchtet:
 *   dev(Name) drückt den Knopf aus dem Test-Modus. unless: entfällt, sobald dieses Gebäude fertig steht.
 *   off: nur ausschalten. risky: fragt vorher nach.
 *   go(Ziel, Text) springt auf der Karte dorthin: 'home', 'raider' (Nest, das angreift) oder ein Gebäudetyp.
 * - tap nennt, was danach im Spiel leuchtet: Anfang der Beschriftung oder ein CSS-Selektor mit . oder [.
 */
const dev = (name, more) => ({ dev: name, ...more });
const go = (target, label) => ({ go: target, label });
const parts = (name, type) => dev(name, { unless: type, label: `${name}: Teile hinstellen`, risky: true });
const REPLAY = ['.map__notice', 'Rückblick abspielen'];
const PROBE = ['Sonde', 'Losfliegen', 'Abwerfen'];
const PARTS_WARN = '„Teile hinstellen“ hebt wenn nötig den Kern und kann einzelne Gebäude ersetzen.';

export const TEST_LIST = [
  {
    version: '0.6.31',
    title: 'Produktion',
    points: [
      {
        id: 'away-notice',
        text: 'Erst „Lager halb voll“, dann „1 Stunde weg“: Auf der Karte steht „1 h weg“ mit dem, was dazukam. Eine Überfallmeldung vorher schließen. Antippen zeigt den Grund, wenn etwas nicht dazukam.',
        steps: [dev('Lager halb voll'), dev('1 Stunde weg')],
        tap: ['.map__notice'],
      },
      {
        id: 'pending-number',
        text: 'Unter der Legierung oben steht klein eine Zahl mit Plus für den Ausgang. Nach „Einsammeln“ liegt sie im Lager.',
        steps: [dev('1 Stunde weg')],
        tap: ['Einsammeln'],
      },
      {
        id: 'output-matches',
        text: 'Schmelze oder Bohrer antippen: Die Menge passt zu dem, was beim Vorspulen ankam.',
        steps: [go('smelter', 'Zur Schmelze')],
      },
      {
        id: 'output-full',
        text: '„Lager füllen“ und die Schmelze antippen: Sie sagt jetzt, dass nichts ankommt und warum. Danach wieder „Lager halb voll“.',
        steps: [dev('Lager füllen'), go('smelter', 'Zur Schmelze'), dev('Lager halb voll')],
      },
    ],
  },
  {
    version: '0.6.31',
    title: 'Boss',
    points: [
      {
        id: 'boss-walks',
        text: '„Zum nächsten Boss“ und eine Weile zusehen: Läuft er sichtbar oder schläft er? Passen Größe und Tempo, wirkt er bedrohlich?',
        warn: 'Deckt die Karte dort auf.',
        steps: [dev('Zum nächsten Boss')],
      },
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
      {
        id: 'boss-ring',
        text: 'Reiter Ring: Siehst du ihn auch dort, blass an derselben Stelle?',
        tap: ['Ring'],
      },
      {
        id: 'boss-shoots',
        text: 'Eine Sonde nah am Boss vorbeischicken, wenn einer in Reichweite ist: Schießt er von dort, wo er gerade ist?',
        steps: [dev('Zum nächsten Boss')],
        tap: PROBE,
      },
    ],
  },
  {
    version: '0.6.31',
    title: 'Nester',
    points: [
      {
        id: 'nest-life',
        text: '„Zum nächsten Nest“ und eine halbe Minute zusehen: Laufen, fressen und schlafen die vier Kreaturen? Wirkt das lebendig?',
        warn: 'Deckt die Karte dort auf.',
        steps: [dev('Zum nächsten Nest')],
      },
      {
        id: 'nest-pack',
        text: '„Rudel sammelt sich“ und knapp zwei Minuten am Nest bleiben: Kommen nach und nach mehr dazu, bevor sie losziehen?',
        warn: 'Hebt deinen Kern auf mindestens Stufe 5 und löst einen echten Angriff auf deine Basis aus.',
        steps: [dev('Rudel sammelt sich', { risky: true })],
      },
    ],
  },
  {
    version: '0.6.31',
    title: 'Wachen',
    points: [
      {
        id: 'guard-patrol',
        text: 'Erst „Alles aufdecken“, „Versorgungskette“ und „Überfall zum Ansehen“. Dann am Außenposten mit Wachstube: Dort gehen zwei Wachen mit ihrer Waffe Streife.',
        warn: '„Versorgungskette“ ersetzt alles, was du draußen gebaut hast.',
        steps: [dev('Alles aufdecken'), dev('Versorgungskette', { risky: true }), dev('Überfall zum Ansehen'), go('guard', 'Zur Wachstube')],
      },
      {
        id: 'guard-road',
        text: 'Wachstube antippen und eine Straße wählen, dann „Wachen sofort“: Die Wachen laufen genau diese Straße ab.',
        steps: [go('guard', 'Zur Wachstube'), dev('Wachen sofort')],
        tap: ['[aria-label="Straße für die Streife"]'],
      },
      {
        id: 'guard-road-ferron',
        text: 'Mit „Ferron“ geht dieselbe Wahl im Leitstand, dort heißt er Schwarmknoten.',
        steps: [dev('Ferron'), go('command', 'Zum Leitstand'), dev('Wachen sofort')],
        tap: ['[aria-label="Straße für die Streife"]'],
      },
      {
        id: 'guard-kael',
        text: '„Überfall zum Ansehen“ mit „Kael“: Es kämpfen Soldaten mit Schild und keine Blöcke mehr.',
        steps: [dev('Kael'), dev('Überfall zum Ansehen')],
        tap: REPLAY,
      },
      {
        id: 'guard-same',
        text: 'Dasselbe mit „Aurora“, „Ferron“ und „Vanta“: Es kämpfen die Wachen, die man sonst sieht. Keine zweite Truppe steht daneben herum.',
        steps: ['Aurora', 'Ferron', 'Vanta'].flatMap((name) => [dev(name), dev('Überfall zum Ansehen')]),
        tap: REPLAY,
      },
      {
        id: 'guard-home',
        text: '„Türme sofort“, dann „Nest greift Basis an“ und zur Hauptbasis gehen: Die Wachen laufen live hin, kämpfen und kommen zurück. Der Angriff ist in höchstens 80 Sekunden da.',
        warn: 'Das ist ein echter Angriff und kann Legierung kosten.',
        steps: [dev('Türme sofort'), dev('Nest greift Basis an', { risky: true }), go('home', 'Zur Hauptbasis')],
      },
    ],
  },
  {
    version: '0.6.31',
    title: 'Raub und Rückblick',
    points: [
      {
        id: 'no-loot',
        text: 'Nach einem abgewehrten Überfall steht nirgends mehr etwas von Beute.',
        steps: [dev('Überfall zum Ansehen')],
        tap: REPLAY,
      },
      {
        id: 'robbery',
        text: '„Horde auf Basis ansehen“: Kommt sie durch, steht in der Meldung, wie viel Legierung geraubt wurde. Halten deine Türme sie auf, wird nichts geraubt. Fühlt sich die Menge fair an?',
        warn: 'Die geraubte Legierung ist wirklich weg.',
        steps: [dev('Horde auf Basis ansehen', { risky: true })],
        tap: REPLAY,
      },
      {
        id: 'replay-closes',
        text: 'Einen Rückblick bis zum Ende ansehen: Er schließt sich nach ein paar Sekunden von selbst.',
        steps: [dev('Überfall zum Ansehen')],
        tap: REPLAY,
      },
      {
        id: 'replay-gone',
        text: 'Danach den Knopf mit dem Schild antippen: Der angesehene Rückblick ist weg, nur ungesehene zählen noch.',
        tap: ['Überfälle und Abwehr'],
      },
    ],
  },
  {
    version: '0.6.32',
    title: 'Sonden',
    points: [
      {
        id: 'probe-aurora',
        text: 'Mit „Aurora“ eine Sonde auf einen langen Weg schicken: Sie springt unterwegs einmal ein Stück.',
        steps: [dev('Aurora')],
        tap: PROBE,
      },
      {
        id: 'probe-others',
        text: 'Zu „Ferron“, „Vanta“ und „Kael“ wechseln und je eine Sonde losschicken: zwei Drohnen nebeneinander, ein langsames Schattenauge, ein Abwurf auf gesehenes Land.',
        steps: [dev('Ferron'), dev('Vanta'), dev('Kael')],
        tap: PROBE,
      },
      {
        id: 'probe-differ',
        text: 'Sehen die vier Sonden verschieden genug aus und spielen sie sich anders?',
        steps: [dev('Aurora'), dev('Ferron'), dev('Vanta'), dev('Kael')],
        tap: PROBE,
      },
    ],
  },
  {
    version: '0.6.32',
    title: 'Kombi-Gebäude',
    points: [
      {
        id: 'melt-burst',
        text: 'Mit „Aurora“ eine Großschmelze verschmelzen, falls noch keine steht. „Großschmelze aufladen“, sie antippen und „Stoßbetrieb“ drücken: Danach läuft dort die Restzeit.',
        warn: PARTS_WARN,
        steps: [dev('Aurora'), parts('Großschmelze', 'megasmelter'), go('megasmelter', 'Zur Großschmelze'), dev('Bau sofort fertig', { unless: 'megasmelter' }), dev('Großschmelze aufladen')],
        tap: ['.merge__go', 'Stoßbetrieb'],
      },
      {
        id: 'merge-clear',
        text: 'Arkologie, Großschmelze und Plasmakraftwerk bei jeder Fraktion antippen: Ist klar, was sie dort Eigenes können?',
        warn: PARTS_WARN,
        steps: [
          parts('Arkologie', 'arcology'), go('arcology', 'Zur Arkologie'), dev('Bau sofort fertig', { unless: 'arcology' }),
          parts('Großschmelze', 'megasmelter'), go('megasmelter', 'Zur Großschmelze'), dev('Bau sofort fertig', { unless: 'megasmelter' }),
          parts('Plasmakraftwerk', 'plasmaplant'), go('plasmaplant', 'Zum Plasmakraftwerk'), dev('Bau sofort fertig', { unless: 'plasmaplant' }),
          dev('Aurora'), dev('Ferron'), dev('Vanta'), dev('Kael'),
        ],
        tap: ['.merge__go'],
      },
    ],
  },
  {
    version: '0.6.32',
    title: 'Gegenschlag, nur Aurora',
    points: [
      {
        id: 'sortie',
        text: '„Gegenschlag bereit“, dann das Nest antippen, das dich überfällt, und die Wache losschicken: Der nächste Überfall wird schwächer oder fällt aus.',
        warn: '„Türme sofort“ hebt deinen Kern auf mindestens Stufe 5 und stellt Türme und eine Wachstube hin.',
        steps: [dev('Aurora'), dev('Türme sofort'), dev('Gegenschlag bereit'), go('raider', 'Zum Nest')],
        tap: ['Gegenschlag'],
      },
      {
        id: 'sortie-away',
        text: 'Solange die Wache weg ist, fehlt sie bei der Verteidigung.',
        tap: ['Überfälle und Abwehr'],
      },
    ],
  },
  {
    version: '0.6.33',
    title: 'Vanta-Turm',
    points: [
      {
        id: 'vanta-number',
        text: '„Horde zum Ansehen“ mit „Vanta“ und den Rückblick abspielen: Bei jedem Schlag aus dem Versteck steht groß eine violette Zahl über der Horde.',
        steps: [dev('Vanta'), dev('Horde zum Ansehen')],
        tap: REPLAY,
      },
      {
        id: 'vanta-twice',
        text: 'Im selben Rückblick auf den Straßenturm achten: Er schlägt erst stark zu und kurz danach noch einmal schwach (−8).',
        steps: [dev('Vanta'), dev('Horde zum Ansehen')],
        tap: REPLAY,
      },
      {
        id: 'vanta-useful',
        text: 'Fühlt sich der Vanta-Turm jetzt nützlich an, auch wenn er schwächer bleibt als die der anderen?',
        steps: [dev('Vanta'), dev('Horde zum Ansehen')],
        tap: REPLAY,
      },
    ],
  },
  {
    version: '0.6.34',
    title: 'Testliste',
    points: [
      {
        id: 'list-strip',
        text: 'Lässt sich mit der Leiste unten gut testen und abhaken, ohne dass sie beim Spielen im Weg ist? Leuchten die richtigen Knöpfe?',
      },
      {
        id: 'list-copy',
        text: '„Ergebnis kopieren“ in der Liste drücken und im Chat einfügen: Kommt der Text vollständig an?',
        tap: ['Liste', 'Ergebnis kopieren'],
      },
    ],
  },
];
