# Stand

Gesamtstand des Spiels. Wird mit jeder Änderung fortgeschrieben.

**Version 0.3.3 · L1 (Figuren): gebaut, wartet auf die Abnahme durch den Inhaber**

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
- Bauen kostet noch nichts. Kosten kommen mit der Wirtschaft (Etappe 2).

## Kartenregeln

- Das Baufeld (12 × 16) liegt mittig im Heimatsektor; dort gilt das Gelände des Spielstands, außerhalb das des Rings. Der Spielstand bleibt Version 1.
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
- Ruinen räumen (einmalige Beute) kommt mit der Wirtschaft.

## Als Nächstes

1. Der Inhaber spielt 0.3.2 auf dem Handy: Wirkt die Basis lebendig? Sind die Figuren groß genug? Zu viel oder zu wenig los? Bleibt das Handy kühl und die Karte flüssig (10 Minuten mit und ohne Figuren)? Dazu die Nachbesserungen aus 0.3.1 (Anzahl KI-Basen, Einblicke). Rückmeldung zu 0.3.0: Gebäude haben noch keine Wirkung (kommt mit der Wirtschaft).
2. K2 (0.4.0): Außenposten und Sperren, erst nach der Abnahme.
3. Danach Etappe 2: Wirtschaft und Offline-Fortschritt, mit dem ersten Bot-Playtest.

Der Kartenplan (geht bei Widerspruch vor dem Projektplan) liegt in den Projektdateien: `/mnt/project-files/docs/KARTENPLAN.md`.

## Ideenliste

- Fertige Gebäude abreißen oder versetzen (bisher lässt sich nur ein laufender Bau abbrechen).

## Änderungsverlauf

- 0.3.3 (2026-12-22): Bautrupp rennt zur Baustelle.
- 0.3.2 (2026-12-22): L1, Figuren in der Basis, Baugerüst, Kampf-Vorführung im Test-Modus.
- 0.3.1 (2026-12-22): Weniger KI-Basen, mit Gebäuden und Bauauftrag zum Ansehen.
- 0.3.0 (2026-12-22): K1, die Ringwelt. Bauen direkt auf der Karte, Ring-Tab.
- 0.2.0 (2026-12-22): Etappe 1, Raster und Bauen.
- 0.1.1 (2026-12-22): Branches und Vercel eingerichtet.
- 0.1.0 (2026-12-22): Grundgerüst.
