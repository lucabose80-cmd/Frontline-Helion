// APP_VERSION muss immer der Version in package.json entsprechen (ein Test prüft das).
export const APP_VERSION = '0.3.3';

// Neueste Version zuerst.
export const CHANGELOG = [
  {
    version: '0.3.3',
    date: '2026-12-22',
    changes: ['Dein Bautrupp rennt jetzt zur Baustelle und baut auch bei kurzen Bauzeiten sichtbar mit'],
  },
  {
    version: '0.3.2',
    date: '2026-12-22',
    changes: [
      'Kleine Figuren laufen durch deine Basis und durch die KI-Basen',
      'Dein Bautrupp steht an der Baustelle: Gerüst, Funken und Jubel, wenn es fertig ist',
      'Unter "Mehr" lassen sich die Figuren ausschalten',
    ],
  },
  {
    version: '0.3.1',
    date: '2026-12-22',
    changes: [
      'Nur noch fünf KI-Basen auf dem Ring, der Rest ist frei',
      'KI-Basen haben Gelände und Gebäude und bauen sichtbar',
      'KI-Basis antippen: was dort steht und gerade gebaut wird',
    ],
  },
  {
    version: '0.3.0',
    date: '2026-12-22',
    changes: [
      'Eine große Ringwelt statt des kleinen Rasters: wischen und stufenlos zoomen',
      'Du baust direkt auf der Karte, mit Straßen, Zielen und KI-Basen rundherum',
      'Neuer Tab "Ring": der ganze Ring mit dem Kern, antippen springt hin',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-22',
    changes: [
      'Deine Kolonie: Kachelraster mit Gelände',
      'Sechs Gebäude bauen und ausbauen, der Bautrupp braucht Zeit',
      'Dein Spielstand bleibt auf dem Gerät gespeichert',
    ],
  },
  {
    version: '0.1.1',
    date: '2026-12-22',
    changes: ['Das Spiel ist online'],
  },
  {
    version: '0.1.0',
    date: '2026-12-22',
    changes: ['Grundgerüst mit Ressourcenleiste und fünf Tabs', 'Test-Modus über ?dev=1'],
  },
];
