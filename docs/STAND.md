# Stand

Gesamtstand des Spiels. Wird mit jeder Änderung fortgeschrieben.

**Version 0.6.0 · K2 (Außenposten und Sperren): gebaut, wartet auf die Abnahme durch den Inhaber** (B1 ist abgenommen)

## Fertig

| Feature | Dateien |
| --- | --- |
| Ressourcenleiste mit 7 Ressourcen und Kurzzahlen | `src/game/resources.js`, `src/components/ResourceBar.jsx`, `format.js` |
| Fünf Tabs (Karte, Ring, Truppen, Forschung, Mehr), am PC zwei Spalten | `src/components/tabs.js`, `TabBar.jsx`, `TabContent.jsx`, `src/styles.css` |
| Chip plus Bottom-Sheet, erstes Beispiel "Neuigkeiten" | `src/components/Sheet.jsx` |
| Pixel-Symbole (8 × 8) | `src/components/PixelIcon.jsx` |
| Test-Modus `?dev=1`: Ressourcen geben und leeren | `src/components/DevPanel.jsx` |
| Nur `main` wird auf Vercel gebaut | `vercel.json` |
| Raster 12 × 16 mit Gelände aus dem Seed (Boden, Fels, Kristall, Wasser, Ruine) | `src/game/terrain.js`, `rng.js` |
| Kommandokern plus 6 Gebäude, Stufe 1 bis 10, Bauzeit 30 s bis 8 h, ein Bautrupp, Abbrechen | `src/game/buildings.js`, `build.js` |
| Ringwelt 64 × 600 aus 5 Segmenten mit Gelände, Straßennetz, Zielen und 20 Heimatplätzen | `src/game/ring.js` |
| Kürzeste Wege auf den Straßen, Entfernung und Reisezeit (45 s je Kachel) | `src/game/routes.js` |
| Karte mit Wischen (Nachlauf), Zoom (2 Finger, Mausrad, Tasten), Knöpfe "Meine Basis", +, − | `src/render/camera.js`, `drawWorld.js`, `drawBase.js`, `src/components/WorldMap.jsx` |
| Basis liegt in der Welt, 5 KI-Basen, die übrigen Heimatplätze sind frei | `MapTab.jsx`, `useWorld.js` |
| KI-Basen mit Gelände, Gebäuden und sichtbarem Bauauftrag (simuliert, 15 min je Auftrag), antippbar | `src/game/ai.js`, `SiteSheet.jsx` |
| Ziele antippen: Name, Entfernung, Reisezeit (nur ansehen) | `SiteSheet.jsx` |
| Ring-Tab: ganzer Ring mit Kern, antippen springt zur Stelle | `src/render/drawRing.js`, `RingTab.jsx` |
| Bauen mit 2 Tipps über ein Sheet, Bautrupp-Zeile unter dem Raster | `MapTab.jsx`, `TileSheet.jsx` |
| Lokaler Spielstand mit Version, unlesbare Stände werden gesichert | `src/game/save.js`, `state.js`, `src/components/useGame.js` |
| Test-Modus: Bau sofort fertig, 1 Stunde vorspulen, neue Kolonie, zu zufälliger Stelle, Bildrate anzeigen | `DevPanel.jsx` |
| Figuren laufen durch die eigene Basis (höchstens 24) und durch KI-Basen (je 6), 10 Bilder/s auf eigener Ebene | `src/render/figures/`, `src/components/FigureLayer.jsx` |
| Bautrupp aus 3 Figuren an der Baustelle, Gerüst, Neubau wächst von unten, Funken, Jubel und Lichtblitz beim Fertigwerden | `figures/crowd.js`, `draw.js`, `drawBase.js` |
| Schalter "Figuren" unter Mehr (eigener Speicher-Schlüssel, nicht im Spielstand) | `useFigureSettings.js`, `TabContent.jsx` |
| Test-Modus: vier Fraktions-Looks, einfrieren, 24/100 Figuren, Kampf vorführen, Millisekunden je Bild | `DevPanel.jsx`, `figures/battle.js` |
| Produktion in 10-Sekunden-Schritten, online wie offline gleich, höchstens 8 h Abwesenheit | `src/game/economy.js`, `time.js`, `balance.js` |
| Baukosten in Legierung, Höchstzahlen je Kernstufe, volle Rückgabe beim Abbrechen | `build.js`, `buildings.js` |
| Kristall, Legierung, Credits im Ausgang, Einsammeln über den Haupt-Knopf oder das Lager | `mainAction.js`, `MapTab.jsx`, `StoreSheet.jsx` |
| Bis zu drei Bautrupps (Kern 1, 4, 7) mit eigenem Sheet und eigenen Figuren | `crews.js`, `CrewSheet.jsx` |
| Speicherdepot 2 × 3 mit Vorschau beim Platzieren, Versetzen fertiger Gebäude mit Rückgängig | `useLayoutMode.js`, `drawBase.js` |
| Status je Gebäude, Warnzeichen auf stehenden oder gebremsten Gebäuden, volle Lager markiert | `status.js`, `TileSheet.jsx`, `ResourceBar.jsx` |
| Test-Modus: 1 und 8 Stunden weg, Lager füllen, Kern +1 Stufe | `DevPanel.jsx` |
| Pixelbilder für alle Gebäude, im Code gezeichnet (Platzhalter bis Etappe 3); ohne Eintrag erscheint der Buchstabe | `src/render/buildingArt.js`, `BuildingIcon.jsx` |
| Ressource in der Leiste antippen: Zugänge, Verbrauch und Summe je Stunde nach Gebäudetyp | `economy.js` (`resourceFlow`), `ResourceSheet.jsx` |
| Kühlpumpe auf Wasser: berührende Schmelzen (auch schräg) gewinnen mehr Legierung, Partner leuchten auf der Karte | `economy.js` (`cooling`), `TileSheet.jsx`, `drawBase.js` |
| Fabrikator: Warteschlange für Ausbauten, läuft auch bei Abwesenheit, Nummer am Gebäude, Liste im Trupp-Sheet | `build.js` (`enqueue`), `crews.js` (`startQueued`), `time.js`, `CrewSheet.jsx` |
| Überladungsspule: lädt mit Energie, die nicht ins Lager passt, von Hand zünden (Sheet oder Haupt-Knopf) | `economy.js` (`ignite`), `mainAction.js`, `MapTab.jsx` |
| Gesperrte Gebäude sind im Bau-Sheet sichtbar ("ab Kern 3") | `build.js` (`unlockLevel`) |
| Test-Modus: Spule voll laden, Zündung beenden, Reihe leeren | `DevPanel.jsx` |
| Verschmelzen: Arkologie, Großschmelze, Plasmakraftwerk, mit Rahmen auf der Karte, Knopf und Rezept im Gebäude-Sheet, Trennen | `src/game/merge.js`, `buildings.js`, `drawBase.js` (`drawMergeFrame`), `TileSheet.jsx` |
| Test-Modus: Teile eines Rezepts hinstellen (ein Knopf je Rezept) | `DevPanel.jsx`, `devRecipes.js` |
| Bot-Playtest: `npm run playtest -- --days 7 --seeds 1-5` | `tools/playtest/` |
| Außenposten (Baupunkt oder Kreuzung) und Sperren (Kreuzung), mit Bautrupp, 2 min | `src/game/outposts.js`, `PlaceSheet.jsx` |
| KI-Transporte zwischen den KI-Basen, sichtbar unter 20 px je Kachel, höchstens 10 Bilder/s | `src/game/convoys.js`, `drawWorld.js` |
| Vorschau einer Sperre (alte Route rot, Umweg gestrichelt) und "Weg zeigen" zu jedem Ziel | `useOverlay.js`, `routes.js` |
| Test-Modus: Außenposten fertig, Außenposten weg, Segment andocken (nur zur Ansicht) | `DevPanel.jsx` |

## Regeln draußen

- Bis zu 1, 2, 3 Bauwerke ab Kern 1, 4, 7, davon höchstens 2 Sperren. Ein Ort, ein Bauwerk, nur eine Stufe.
- Außenposten kostet 120, Sperre 80 Legierung. Abbrechen gibt alles zurück, Abreißen nichts.
- Bauen darf man bis 60 Kacheln Weg von der Basis oder einem fertigen Außenposten.
- Sperren wirken nur auf Fremde. Ohne freien Weg geht es mit 50 % Aufschlag je Sperre hindurch.
- KI-Transporte fahren 4 s je Kachel (viel schneller als Trupps mit 45 s), damit man Umwege sieht. Eine neue Sperre wirkt ab der nächsten Fahrt. Nichts davon wird gespeichert.
- Spielstand Version 4 (`outposts`).

## Wirtschaftsregeln

- Alle Zahlen stehen in `balance.js` und `buildings.js`.
- Gerechnet wird in Schritten von 10 s: Kern und Reaktoren, dann Recycler und Bohrer, Hydrokultur, Schmelze. Fehlt Energie, laufen alle Verbraucher anteilig.
- Bezahlt wird nur aus dem Lager. Die Lagergrenze gilt für Lager plus Ausgang. Ein Gebäude mit vollem Lager steht und verbraucht nichts.
- Der Kommandokern liefert immer etwas Nahrung, Wasser, Energie und Legierung, damit es keine Sackgasse gibt.
- Nahrung und Wasser werden erst mit dem Personal gebraucht.
- Kühlung: nur die stärkste berührende Pumpe zählt, der Verbrauch bleibt gleich.
- Warteschlange: nur Ausbauten, nur wenn alle Trupps belegt sind, bezahlt beim Einreihen, Herausnehmen gibt alles zurück. Sie läuft auch nach dem 8-Stunden-Deckel weiter.
- Zündung: Bohrer, Schmelze, Recycler und Hydrokultur arbeiten dreifach und verbrauchen dreifach Rohstoffe, die Energie bleibt einfach. Nie automatisch.
- Höchstzahl, Freischaltung und Bauzeit werden über `countLimit`, `unlockLevel`/`buildBlocker` und `buildSeconds` abgefragt (später je Fraktion verschieden).
- Spielstand Version 3 (Warteschlange, Ladung, Zündung). Ältere Stände werden übernommen, ein laufender Bau läuft weiter.

## Verschmelzregeln

- Ein Rezept liegt, wenn die Teile das Rechteck genau ausfüllen. Alle fertig, gleiche Stufe, nicht in der Warteschlange. Die Großschmelze gibt es nur quer.
- Arkologie und Großschmelze ab Kern 3, Plasmakraftwerk ab Kern 4.
- Verschmelzen ist kostenlos, belegt aber einen Bautrupp und dauert halb so lang wie der Ausbau auf die Stufe der Teile (`mergeSeconds`). Das Gebäude trägt so lange `merging`; Serienbetrieb und zweite Ladung kommen erst danach. Abbrechen stellt die Teile wieder hin.
- Trennen ist kostenlos, sofort und ohne Trupp. Kein Verschmelzen von Verschmolzenem.
- Dauer eines laufenden Auftrags immer über `jobSeconds`.
- Teile zählen für die Höchstzahl weiter (`countOf`). Kosten, Erzeugung und Verbrauch sind die Summe der Teile, die Bauzeit ist die eines Gebäudes.
- Großschmelze: je volle Stunde ohne Stocken +5 % bis +10 % (`streakMs`). Plasmakraftwerk: zwei Ladungen, Zünden verbraucht eine.
- Die Wirkung der Arkologie (weniger Nahrung) kommt mit dem Personal in Z2. Dort beim Verschmelzen auch die Besetzung zusammenzählen und beim Trennen verteilen.
- Das Feld `parts` hält die Teile fest. Spielstand-Version bleibt 3.
- Namen über `buildingName`, Ausbaukosten über `upgradeCost`, Ausbauende über `upgradeEnd`, Platzprüfung nur über `fits` (offen für die Fraktionen).

## Figurenregeln

- Figuren zeigen nur: Sie lesen den Spielstand und ändern ihn nie. Nichts wird gespeichert, `src/game/` importiert nichts aus `figures/`.
- Sie laufen auf den Kanten zwischen den Kacheln. Gebäude sind links und rechts 2 Grafik-Pixel schmaler.
- Der Bautrupp rennt (4 Grafik-Pixel je Schritt) zu einer neuen Baustelle, sonst wäre er bei 30 s Bauzeit erst gegen Ende dort.
- Sie sind nicht antippbar. Nicht gezeichnet wird unter 14 px Kachelgröße, außer Sicht, bei offenem Sheet und im Hintergrund. Nach 2 Minuten ohne Berührung halbe Rate, bei "Bewegung reduzieren" stehen sie still.
- Bis zur Fraktionswahl (Etappe 4) ist man Aurora.

## Bauregeln

- Alle Gebäude einer Kachelfläche müssen auf erlaubtem Gelände stehen: der Kristallbohrer nur auf Fels oder Kristallader, alle anderen nur auf Boden. Wasser und Ruinen sind unbebaubar.
- Kein Gebäude kommt über die Stufe des Kommandokerns.
- Um den Kern bleibt eine Zone von 6 × 6 Kacheln immer freier Boden.
- Bauen und Ausbauen kostet Legierung. Versetzen ist kostenlos und braucht keinen Trupp; der Kommandokern und Baustellen bleiben stehen.

## Kartenregeln

- Das Baufeld (12 × 16) liegt mittig im Heimatsektor; dort gilt das Gelände des Spielstands, außerhalb das des Rings. 
- Ein Segment hängt nur von Seed und eigener Nummer ab, damit der Ring wachsen kann.
- Im Höchst-Baufeld (20 × 28) liegen keine Ziele und nur die eigene Zufahrt.
- Ein Tipp aufs Baufeld unter 24 px Kachelgröße zoomt nur heran.
- Die Kameraposition wird nicht gespeichert.
- KI-Basen folgen allein aus Seed, Heimatplatz und Uhrzeit, nichts davon wird gespeichert. Ihre Stufen fangen nach einigen Stunden wieder bei 1 an.

## Regeln, die Tests erzwingen

- Version in `package.json`, `APP_VERSION` und oben im `CHANGELOG` ist gleich.
- `src/game/` enthält keinen Zufall, keine Uhrzeit, kein `Math.pow`/`**`, kein React und kein Firebase.
- Jeder Tab passt ohne Scrollen, Tippflächen sind mindestens 40 px groß, keine Fehler in der Konsole.

## Hosting

- Vercel-Projekt `frontline-helion` (Team `luca-boese-s-projects`), baut nur `main`.
- `main` und `develop` liegen auf GitHub. Standard-Branch auf GitHub ist noch der erste Arbeitsbranch; umstellen auf `main` kann nur der Inhaber (Settings, General).

## Offen

- Der Plan sieht ein privates Repo vor.
- Ruinen räumen (einmalige Beute) kommt mit dem Rückkehrbericht (Z3).

## Als Nächstes

1. Der Inhaber spielt 0.6.0: Macht es Spaß, Orte zu besetzen? Versteht man, welchen Weg eine Sperre zumacht?
2. Nach der Abnahme Z2 (0.7.0): Personal, Moral, Messe, Landeplattform, Credits, dazu die Biosphäre als weiteres Rezept. Z3 ist 0.8.0, Z4 0.9.0.

Der Kartenplan (geht bei Widerspruch vor dem Projektplan) liegt in den Projektdateien: `/mnt/project-files/docs/KARTENPLAN.md`.

## Ideenliste

- Fertige Gebäude abreißen.
- Weitere Verschmelz-Rezepte: Biosphäre (Z2), Bastion (Etappe 4), eins je Fraktion.

## Änderungsverlauf

- 0.6.0 (2026-12-23): K2, Außenposten, Sperren, KI-Transporte, Weg zeigen.
- 0.5.2 (2026-12-23): Verschmelzen mit Bautrupp, Bauzeit und Animation.
- 0.5.1 (2026-12-23): V1, Gebäude verschmelzen.
- 0.5.0 (2026-12-22): B1, Kühlpumpe, Fabrikator, Überladungsspule.
- 0.4.1 (2026-12-22): Pixelbilder für Gebäude, Auswahlrahmen um das ganze Gebäude, Ressourcen-Sheet.
- 0.4.0 (2026-12-22): Z1, Wirtschaft: Produktion, Kosten, Lager, Bautrupps, Depot, Versetzen.
- 0.3.3 (2026-12-22): Bautrupp rennt zur Baustelle.
- 0.3.2 (2026-12-22): L1, Figuren in der Basis, Baugerüst, Kampf-Vorführung im Test-Modus.
- 0.3.1 (2026-12-22): Weniger KI-Basen, mit Gebäuden und Bauauftrag zum Ansehen.
- 0.3.0 (2026-12-22): K1, die Ringwelt. Bauen direkt auf der Karte, Ring-Tab.
- 0.2.0 (2026-12-22): Etappe 1, Raster und Bauen.
- 0.1.1 (2026-12-22): Branches und Vercel eingerichtet.
- 0.1.0 (2026-12-22): Grundgerüst.
