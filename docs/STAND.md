# Stand

Gesamtstand des Spiels. Wird mit jeder Änderung fortgeschrieben.

**Version 0.3.1 · K1 (Der Ring): vom Inhaber grundsätzlich abgenommen, mit Nachbesserungen**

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

1. Der Inhaber spielt die Nachbesserungen (0.3.1) und sagt, ob die Anzahl der KI-Basen und die Einblicke passen. Rückmeldung zu 0.3.0: Gebäude haben noch keine Wirkung (kommt mit der Wirtschaft).
2. K2 (0.4.0): Außenposten und Sperren, erst nach der Abnahme.
3. Danach Etappe 2: Wirtschaft und Offline-Fortschritt, mit dem ersten Bot-Playtest.

Der Kartenplan (geht bei Widerspruch vor dem Projektplan) liegt in den Projektdateien: `/mnt/project-files/docs/KARTENPLAN.md`.

## Ideenliste

- Fertige Gebäude abreißen oder versetzen (bisher lässt sich nur ein laufender Bau abbrechen).

## Änderungsverlauf

- 0.3.1 (2026-12-22): Weniger KI-Basen, mit Gebäuden und Bauauftrag zum Ansehen.
- 0.3.0 (2026-12-22): K1, die Ringwelt. Bauen direkt auf der Karte, Ring-Tab.
- 0.2.0 (2026-12-22): Etappe 1, Raster und Bauen.
- 0.1.1 (2026-12-22): Branches und Vercel eingerichtet.
- 0.1.0 (2026-12-22): Grundgerüst.
