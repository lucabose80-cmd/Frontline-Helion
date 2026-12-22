# Stand

Gesamtstand des Spiels. Wird mit jeder Änderung fortgeschrieben.

**Version 0.2.0 · Etappe 1 (Raster und Bauen): fertig**

## Fertig

| Feature | Dateien |
| --- | --- |
| Ressourcenleiste mit 7 Ressourcen und Kurzzahlen | `src/game/resources.js`, `src/components/ResourceBar.jsx`, `format.js` |
| Fünf Tabs mit Platzhaltern, am PC zwei Spalten | `src/components/tabs.js`, `TabBar.jsx`, `TabContent.jsx`, `src/styles.css` |
| Chip plus Bottom-Sheet, erstes Beispiel "Neuigkeiten" | `src/components/Sheet.jsx` |
| Pixel-Symbole (8 × 8) | `src/components/PixelIcon.jsx` |
| Test-Modus `?dev=1`: Ressourcen geben und leeren | `src/components/DevPanel.jsx` |
| Nur `main` wird auf Vercel gebaut | `vercel.json` |
| Raster 12 × 16 mit Gelände aus dem Seed (Boden, Fels, Kristall, Wasser, Ruine) | `src/game/terrain.js`, `rng.js` |
| Kommandokern plus 6 Gebäude, Stufe 1 bis 10, Bauzeit 30 s bis 8 h, ein Bautrupp, Abbrechen | `src/game/buildings.js`, `build.js` |
| Canvas mit Platzhaltern, Lupe beim Antippen kleiner Kacheln | `src/render/drawBase.js`, `src/components/BaseCanvas.jsx` |
| Bauen mit 2 Tipps über ein Sheet, Bautrupp-Zeile unter dem Raster | `ColonyTab.jsx`, `TileSheet.jsx` |
| Lokaler Spielstand mit Version, unlesbare Stände werden gesichert | `src/game/save.js`, `state.js`, `src/components/useGame.js` |
| Test-Modus: Bau sofort fertig, 1 Stunde vorspulen, neue Kolonie | `DevPanel.jsx` |

## Bauregeln

- Alle Gebäude einer Kachelfläche müssen auf erlaubtem Gelände stehen: der Kristallbohrer nur auf Fels oder Kristallader, alle anderen nur auf Boden. Wasser und Ruinen sind unbebaubar.
- Kein Gebäude kommt über die Stufe des Kommandokerns.
- Um den Kern bleibt eine Zone von 6 × 6 Kacheln immer freier Boden.
- Bauen kostet noch nichts. Kosten kommen mit der Wirtschaft (Etappe 2).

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

Etappe 2: Wirtschaft und Offline-Fortschritt, mit dem ersten Bot-Playtest.

## Ideenliste

- Fertige Gebäude abreißen oder versetzen (bisher lässt sich nur ein laufender Bau abbrechen).

## Änderungsverlauf

- 0.2.0 (2026-12-22): Etappe 1, Raster und Bauen.
- 0.1.1 (2026-12-22): Branches und Vercel eingerichtet.
- 0.1.0 (2026-12-22): Grundgerüst.
