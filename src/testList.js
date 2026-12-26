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
    version: '0.6.72',
    title: 'Boss-Laufrichtungen, Sabber, Sterben',
    points: [
      {
        id: 'boss-walk',
        text: 'Boss beim Laufen: Schaut er in die Richtung, in die er geht (zu dir, weg, links, rechts)? Passt das Speien zum Maul?',
        steps: [dev('Alles aufdecken'), dev('Alles in Sicht'), dev('Zum nächsten Boss'), dev('Boss wecken'), dev('Sonde zum Boss')],
      },
      {
        id: 'nest-drool',
        text: 'Am Nest: Sehen Gifttropfen und die angenagten Knochen jetzt gut aus, ohne die grünen Striche?',
        steps: [dev('Alles aufdecken'), dev('Alles in Sicht'), dev('Zum nächsten Nest')],
      },
      {
        id: 'pack-falls',
        text: 'Überfall: Fallen auch kleine Gruppen (Rudel, Spähtrupp) einzeln nacheinander statt alle auf einmal?',
        steps: [dev('Türme sofort'), go('plasma', 'Zum Plasmaturm'), dev('Basisangriff ansehen')],
      },
    ],
  },
  {
    version: '0.6.73',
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
  {
    version: '0.6.74',
    title: 'Gegner neu gezeichnet',
    points: [
      {
        id: 'beasts-fine-insects',
        text: 'Insekten-Nest: Sehen die Tiere so fein aus wie das Nest? Laufen, Beißen und Schlafen ansehen.',
        steps: [dev('Alles aufdecken'), dev('Alles in Sicht'), dev('Zum Insekten-Nest')],
      },
      {
        id: 'beasts-fine-hides',
        text: 'Bestien-Nest: Dasselbe. Passen Größe und Stil zu Nest und Boss?',
        steps: [dev('Zum Bestien-Nest')],
      },
      {
        id: 'beasts-fine-battle',
        text: 'Überfall: Sind Anführer und große Gegner zu erkennen, blitzen Treffer auf, stirbt jedes Tier einzeln sichtbar? Ruckelt etwas?',
        steps: [dev('Türme sofort'), go('plasma', 'Zum Plasmaturm'), dev('Basisangriff ansehen')],
      },
    ],
  },
  {
    version: '0.6.75',
    title: 'Probekolonie Ferron',
    points: [
      {
        id: 'swarm-opening',
        text: 'Die ersten zehn Minuten: Reaktorzelle, Fräsdrohne (auf Fels) und Schmelzwabe bauen. Fühlt sich der Anfang wie ein anderes Spiel an?',
        steps: [dev('Probekolonie Ferron starten')],
      },
      {
        id: 'swarm-parallel',
        text: 'Zwei Sachen gleichzeitig bauen: Sieht man, dass Drohnen bauen? Ist klar, warum freie Drohnen gut sind?',
        steps: [dev('Probekolonie Ferron starten')],
      },
      {
        id: 'swarm-reach',
        text: 'Angebaut wird nur an den markierten Stellen (Bohrer überall auf Fels). Verständlich? Beim Versetzen genauso?',
        steps: [dev('Probekolonie Ferron starten')],
      },
      {
        id: 'swarm-sheet',
        text: 'Unten rechts auf die Drohnenzahl tippen: arbeiten, bauen, frei und „Nächste Drohne“ verständlich? Schlüpfen am Stock sichtbar Drohnen?',
        steps: [dev('Probekolonie Ferron starten')],
        tap: ['[title="Schwarm"]'],
      },
      {
        id: 'swarm-short',
        text: 'Bauen, bis keine Drohne frei ist: Steht vorher da, was langsamer läuft? „+10 Drohnen“ hilft zum Weiterprobieren.',
        steps: [dev('Probekolonie Ferron starten'), dev('+10 Drohnen')],
      },
      {
        id: 'swarm-own-base',
        text: 'Zurück zur eigenen Basis: Ist sie unverändert? Danach wieder „Probekolonie Ferron starten“: Geht die Probe dort weiter?',
        steps: [dev('Zurück zur eigenen Basis'), dev('Probekolonie Ferron starten')],
      },
    ],
  },
];
