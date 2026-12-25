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
    version: '0.6.50',
    title: 'Anführer erkennbar',
    points: [
      {
        id: 'leader-look',
        text: 'Eine Horde ansehen: Erkennst du den Anführer sofort, auch herausgezoomt, und verwechselst ihn nicht mehr mit den besonderen Gegnern?',
        steps: [dev('Horde zum Ansehen'), dev('Horde auf Basis ansehen')],
        tap: REPLAY,
      },
    ],
  },
  {
    version: '0.6.51',
    title: 'Effekte und Gelände',
    points: [
      {
        id: 'effects-merged',
        text: '„Alle Effekte ansehen“ mit allen vier Fraktionen: Sieht man bei jedem Gebäude, dass es läuft oder wirkt, und passt das zur Fraktion?',
        warn: '„Alle Effekte ansehen“ hebt wenn nötig den Kern, baut Gebäude um und setzt die Lager.',
        steps: [dev('Aurora'), dev('Alle Effekte ansehen', { risky: true }), dev('Ferron'), dev('Vanta'), dev('Kael'), go('home', 'Zur Basis')],
      },
      {
        id: 'ignite-wave',
        text: '„Alle Effekte ansehen“, dann unten „Spule zünden“: Sieht man Blitz und Welle vom Kraftwerk, und bleibt sichtbar, was verstärkt wird?',
        warn: '„Alle Effekte ansehen“ hebt wenn nötig den Kern, baut Gebäude um und setzt die Lager.',
        steps: [dev('Alle Effekte ansehen', { risky: true }), go('home', 'Zur Basis')],
        tap: ['.main-action'],
      },
      {
        id: 'arrival-pace',
        text: 'Mit „Vanta“ die Leute öffnen (Knopf mit den Figuren): Steht dort, wie oft jemand einzieht, und wie viel schneller als sonst?',
        warn: '„Alle Effekte ansehen“ hebt wenn nötig den Kern, baut Gebäude um und setzt die Lager.',
        steps: [dev('Vanta'), dev('Alle Effekte ansehen', { risky: true })],
      },
      {
        id: 'ground-tile',
        text: 'Gebäude und Pumpe direkt neben Fels, Kristall und Wasser: Sieht es jetzt sauber aus, ohne abgeschnittene Steine oder Wasser auf dem Bauplatz?',
        steps: [go('home', 'Zur Basis')],
      },
    ],
  },
  {
    version: '0.6.52',
    title: 'Horden als Einzelwesen, niemand läuft über Wasser',
    points: [
      {
        id: 'horde-lanes',
        text: 'Horde ansehen und abspielen: Laufen die Tiere breit verteilt statt auf einer Spur, und fallen sie einzeln nacheinander, während die Zahl über der Horde mitzählt?',
        steps: [dev('Horde zum Ansehen'), dev('Horde auf Basis ansehen')],
        tap: REPLAY,
      },
      {
        id: 'horde-factions',
        text: 'Dasselbe mit jeder Fraktion: Aurora holt zuerst die Großen, Ferron zuerst die Kleinen, Vanta das stärkste Tier, Kael reißt ganze Gruppen um?',
        steps: [dev('Aurora'), dev('Ferron'), dev('Vanta'), dev('Kael'), dev('Horde zum Ansehen')],
        tap: REPLAY,
      },
      {
        id: 'no-water',
        text: 'Gegner, Wachen und Arbeiter beobachten: Läuft noch jemand, der nicht fliegt, durchs Wasser? Über eine eigene Straße darf man.',
        steps: [dev('Horde auf Basis ansehen'), dev('Horde sammelt sich')],
      },
    ],
  },
  {
    version: '0.6.53',
    title: 'Wachen beim Gegenschlag',
    points: [
      {
        id: 'sortie-seen',
        text: '„Gegenschlag bereit“, „Zum Nest“, dort „Gegenschlag“ antippen: Sieht man die Wachen mit Schild zum Nest laufen und dort kämpfen?',
        warn: '„Gegenschlag bereit“ hebt deinen Kern auf mindestens Stufe 5 und stellt Türme und eine Wachstube hin.',
        steps: [dev('Aurora'), dev('Gegenschlag bereit', { risky: true }), go('raider', 'Zum Nest')],
        tap: ['Gegenschlag'],
      },
      {
        id: 'sortie-away',
        text: 'Gleich danach den Schild-Knopf rechts antippen: Steht beim Angriff auf die Hauptbasis „Wachen fehlen noch“? Dann „Horde auf Basis ansehen“: Kämpfen sie wieder mit?',
        steps: [dev('Horde auf Basis ansehen')],
      },
    ],
  },
  {
    version: '0.6.54',
    title: 'Felsen räumen und Wasser zuschütten',
    points: [
      {
        id: 'clear-rock',
        text: 'In der Basis einen Felsen und eine Wasserkachel antippen und räumen: Ist der Knopf klar, und sieht man die Arbeit? Danach „Räumen sofort fertig“.',
        steps: [dev('Lager füllen'), go('rock', 'Zum Felsen'), go('water', 'Zum Wasser'), dev('Räumen sofort fertig')],
      },
      {
        id: 'clear-factions',
        text: 'Mit allen vier Fraktionen räumen: Fühlt es sich verschieden an (Aurora 2 × 2, Ferron Drohnen mit Ertrag, Vanta Versteck, Kael Türme auf Fels)?',
        steps: [dev('Lager füllen'), dev('Aurora'), dev('Ferron'), dev('Vanta'), dev('Kael'), go('rock', 'Zum Felsen'), dev('Räumen sofort fertig'), dev('Gelände zurücksetzen')],
      },
      {
        id: 'clear-outpost',
        text: 'Im Außenposten einen Felsen räumen: Gehen Leute hin, und passt der Preis? Und eine geräumte Kachel antippen: Lässt sie sich zurückholen?',
        steps: [dev('Außenposten sofort'), dev('Lager füllen'), dev('Räumen sofort fertig')],
      },
    ],
  },
];
