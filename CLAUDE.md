# Frontline Helion

Online-Idle-Spiel fürs Handy im Hochformat. React + Vite, reines CSS, später Firebase (Spark) und Capacitor. Sprache in Oberfläche, Doku und Commits: Deutsch.

**Zuerst lesen:** `docs/STAND.md` (was fertig ist, was als Nächstes kommt). Der vollständige Projektplan liegt in den Projektdateien unter `/mnt/project-files/docs/PROJEKTPLAN.md`.

## Befehle

- `npm run dev`: lokaler Server, Test-Modus über `?dev=1`
- `npm test`: Vitest
- `npm run test:smoke`: baut die App und prüft sie mit Playwright auf iPhone SE, iPhone 13 und PC

`@playwright/test` ist fest auf eine Version gesetzt, weil die Cloud-Umgebung den passenden Browser vorinstalliert hat. Auf einem eigenen Rechner einmal `npx playwright install chromium` ausführen.

## Branches und Deploys

- `main` ist, was Spieler bekommen. Nur `main` wird auf Vercel gebaut (geregelt in `vercel.json`).
- `develop` ist der Integrationsbranch. Jedes Thema bekommt einen eigenen Branch und einen PR gegen `develop`.
- Nach grünen Tests darf der PR selbst gemergt werden. `develop` geht nur gebündelt und stabil nach `main`.
- Vor dem Merge `develop` einmischen, Konflikte von Hand lösen, nächste freie Versionsnummer nehmen.
- Keine Force-Pushes auf fremde oder bereits gemergte Branches.
- Keine GitHub Actions, die von selbst starten.

## Pflicht bei jeder Änderung

1. `APP_VERSION` und `CHANGELOG` in `src/version.js` hochzählen, `package.json` (und Lockfile) auf dieselbe Version.
2. `docs/STAND.md` fortschreiben: Features, Dateien, Regeln, offene Punkte, eine Zeile im Änderungsverlauf.
3. `npm test` grün; bei Änderungen an der Oberfläche auch `npm run test:smoke`; bei Spiellogik der Bot-Playtest (ab Etappe 2).
4. `src/testList.js` pflegen: neue Testpunkte für den Nutzer anhängen, abgenommene löschen (Regeln stehen oben in der Datei). Das ist die Abhakliste im Test-Modus.

## Architektur

- `src/game/`: Spielregeln als reine JS-Module. Kein React, kein Firebase, keine Uhrzeit. Kein `Math.random()` (Seed-Generator im Spielstand) und kein `Math.pow`/`**` (eigene Funktion), damit alle Geräte gleich rechnen.
- `src/render/`: Canvas, Kachel-Atlas, Licht (ab Etappe 1).
- `src/components/`: React-Oberfläche. `src/online/`: Firebase (ab Etappe 5).
- `tools/playtest/`: Bots. `tools/art/`: Grafik-Pipeline.

## Oberfläche

- Referenz 390 × 844. Jeder Tab passt ohne Scrollen auf einen Bildschirm; Details kommen in ein Sheet.
- Neue Panels immer als Chip plus Bottom-Sheet (`ChipSheet`).
- Tippflächen mindestens 40 px hoch, Abstand mindestens 8 px.
- Pixel-Symbole (`PixelIcon`) statt Emojis.
- Jede neue Funktion bekommt einen Schalter im Test-Modus (`DevPanel`).
- Alles Neue oder Geänderte (Gebäude, Türme, Einheiten, Wachfiguren) passt zum Stil seiner Fraktion, auch Figuren, Rauch, Effekte, Schadensstufen (1 bis 3) und Versorgungsmangel (knapp, kaum noch). Vor der Freigabe alle diese Zustände ansehen.
- Nichts darf wie aufgeklebt aussehen: Neues wird im Bild selbst gezeichnet (Licht sitzt genau auf der Lampe, die im Sprite steckt, Dunkel entsteht im Sprite). Passt es nicht sauber auf das Vorhandene, das ganze Stück neu zeichnen. Vor der Freigabe nah herangezoomt ansehen.

## Grenzen

- Etappen strikt nacheinander. Neue Ideen in die Ideenliste in `docs/STAND.md`.
- Spielrichtung, Kosten, Konten und Firebase-Einstellungen entscheidet immer der Projektinhaber.
- Keine Schlüssel oder Signaturdateien ins Repo.
- Keine Lootboxen, keine zwei Boni mit derselben Wirkung, Gebäude werden nie zerstört.
