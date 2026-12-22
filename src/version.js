// APP_VERSION muss immer der Version in package.json entsprechen (ein Test prüft das).
export const APP_VERSION = '0.3.0';

// Neueste Version zuerst.
export const CHANGELOG = [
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
