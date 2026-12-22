# Stand

Gesamtstand des Spiels. Wird mit jeder Änderung fortgeschrieben.

**Version 0.1.0 · Etappe 0 (Gerüst): Code fertig, Vercel und Branches offen**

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

## Offen in Etappe 0

- `main` und `develop` anlegen.
- Vercel-Projekt anlegen, danach prüfen: `main` ist online, ein Push auf `develop` erzeugt keinen Deploy.
- Der Plan sieht ein privates Repo vor.

## Als Nächstes

Etappe 1: Raster 12 × 16 mit Gelände, 6 Grundgebäude, Bauzeit, lokaler Spielstand.

## Ideenliste

Noch leer.

## Änderungsverlauf

- 0.1.0 (2026-12-22): Grundgerüst.
