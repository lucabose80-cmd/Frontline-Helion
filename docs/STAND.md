# Stand

Gesamtstand des Spiels. Wird mit jeder Änderung fortgeschrieben.

**Version 0.1.1 · Etappe 0 (Gerüst): fertig, nur das Repo ist noch öffentlich**

## Fertig

| Feature | Dateien |
| --- | --- |
| Ressourcenleiste mit 7 Ressourcen und Kurzzahlen | `src/game/resources.js`, `src/components/ResourceBar.jsx`, `format.js` |
| Fünf Tabs mit Platzhaltern, am PC zwei Spalten | `src/components/tabs.js`, `TabBar.jsx`, `TabContent.jsx`, `src/styles.css` |
| Chip plus Bottom-Sheet, erstes Beispiel "Neuigkeiten" | `src/components/Sheet.jsx` |
| Pixel-Symbole (8 × 8) | `src/components/PixelIcon.jsx` |
| Test-Modus `?dev=1`: Ressourcen geben und leeren | `src/components/DevPanel.jsx` |
| Nur `main` wird auf Vercel gebaut | `vercel.json` |

Der Spielstand lebt noch nur im Arbeitsspeicher. Speichern kommt in Etappe 1.

## Regeln, die Tests erzwingen

- Version in `package.json`, `APP_VERSION` und oben im `CHANGELOG` ist gleich.
- `src/game/` enthält keinen Zufall, keine Uhrzeit, kein `Math.pow`/`**`, kein React und kein Firebase.
- Jeder Tab passt ohne Scrollen, Tippflächen sind mindestens 40 px groß, keine Fehler in der Konsole.

## Hosting

- Vercel-Projekt `frontline-helion` (Team `luca-boese-s-projects`), baut nur `main`.
- `main` und `develop` liegen auf GitHub. Standard-Branch auf GitHub ist noch der erste Arbeitsbranch; umstellen auf `main` kann nur der Inhaber (Settings, General).

## Offen

- Der Plan sieht ein privates Repo vor.

## Als Nächstes

Etappe 1: Raster 12 × 16 mit Gelände, 6 Grundgebäude, Bauzeit, lokaler Spielstand.

## Ideenliste

Noch leer.

## Änderungsverlauf

- 0.1.1 (2026-12-22): Branches und Vercel eingerichtet.
- 0.1.0 (2026-12-22): Grundgerüst.
