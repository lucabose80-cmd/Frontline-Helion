# Stand

Gesamtstand des Spiels. Wird mit jeder Änderung fortgeschrieben.

**Version 0.6.78 · Probekolonie Ferron verständlicher, sichtbares Schlüpfen**, dazu **0.6.77 · Boss plant beim Bau um**, dazu **0.6.76 · Probekolonie Ferron (F1a Schwarmstart, nur Test-Modus)**, dazu **0.6.75 · Gift und Weg des Bosses**, dazu **0.6.74 · Gegner neu gezeichnet**, dazu **0.6.73 · Kaels Panzerturm**, dazu **0.6.72 · Boss-Laufrichtungen und Sterben nacheinander**, dazu **0.6.71 · Große Straßentürme**, dazu **0.6.70 · Große Türme im Außenposten**, dazu **0.6.69 · Turmangriffe von Ferron, Vanta und Kael neu gezeichnet**, dazu **0.6.68 · Boss und Nester neu gezeichnet**, dazu **0.6.67 · Kaels Kanonenfeuer**, dazu **0.6.66 · Große Türme (2 × 2) in der Hauptbasis**, dazu **0.6.65 · Basistürme so fein wie die Figuren**, dazu **0.6.64 · Kael mit eigener Form, ruhige Wachen, echte Angriffe in der Vorführung**, dazu **0.6.63 · Neue Figuren (D4, Teil 1)**, dazu **0.6.62 · Lampen sauber auf den Mauern**, dazu **0.6.61 · Abendlicht und Stromausfall sichtbar**, dazu **0.6.60 · Dämmerung, Licht und Power-Modus (D3)**, dazu **0.6.59 · Regel für stimmige Grafik (nur Doku)**, dazu **0.6.58 · Kein Weg mehr durchs Wasser, Aurora-Gebäude aus Stahl**, dazu **0.6.57 · Horde ohne Ruckeln und außen um Wasser herum, Gebäude ohne Platte darunter**, dazu **0.6.56 · Ladeanzeige im Gebäude, Horde läuft auch beim Angriff um Wasser**, dazu **0.6.55 · Reaktor je Fraktion, Kampf am Nest, Wassergraben zum Testen**, dazu **0.6.54 · Felsen räumen und Wasser zuschütten**, dazu **0.6.53 · Gegenschlag sichtbar, fehlende Wachen werden gesagt**, dazu Horden aus Einzelwesen, niemand läuft durchs Wasser (0.6.52), dazu **0.6.51 · Effekte an allen Gebäuden, Zünden mit Animation, Gelände neben Bauten sauber**, dazu **0.6.50 · Anführer der Horden erkennbar**, dazu **0.6.49 · Neue Türme, Angriffe, Mauern und feinere Bauten (D2)**, dazu **0.6.48 · Testliste aufgeräumt**, dazu **0.6.47 · Auroras Wachen kämpfen bis zum Ende**, dazu Horden mit 30 Tieren, Nester leeren sich (0.6.46), dazu **0.6.45 · Unter Bauten ist der Boden frei, Sträucher in Bodenfarben**, dazu **0.6.44 · Jede Kombi-Wirkung nur bei einer Fraktion**, dazu **0.6.43 · Eigenes Nest je Art**, dazu **0.6.42 · Grenze der Basis schneidet nichts ab, Ruinen und Sträucher erkennbar**, dazu **0.6.41 · Neuer Boden**, dazu **0.6.40 · Testleiste klein im Rückblick**, dazu **0.6.39 · Straße der Streife mit Knöpfen, Schüsse der Wachen**, dazu Neue Gegner in zwei Arten (0.6.38), dazu Vantas Turm und Schläge neu, Gegenschlag auch für die Hauptbasis, klare Texte der Kombi-Gebäude (0.6.37), dazu Boss speit Gift, Rudel kommt aus dem Nest (0.6.36), dazu Testliste im Spiel (Test-Modus), Leiste repariert (0.6.35), dazu Vantas Türme schlagen zweimal, gut sichtbar, und werden seltener überfallen (0.6.33), dazu Sonden, Kombi-Gebäude und Gegenschlag je Fraktion (E2, 0.6.32), dazu Wachen kämpfen selbst und wählen ihre Straße, keine Beute mehr, Rückblicke gehen weg (0.6.31), wandernder Boss und Kreaturen um die Nester (H2, 0.6.30), Anzeige der Produktion stimmt mit dem überein, was ankommt (0.6.29), unterbrochene Straßen je Fraktion eigen gezeichnet (0.6.28), Überfälle länger und nur gemeinsam zu halten, lebendige Patrouillen, Rückblick mit eigenen Waffen (0.6.27), dazu Hauptbasis verteidigen (H1): Türme, Wachstube, Angriffe aus dem Nest (0.6.26), Wellen verschieden stark, Schaden am Angriffsort, drehende Geschütze, klarer Rückblick (0.6.25), Einfahrten an den Stationen aus jeder Richtung (0.6.24), Versorgung draußen auf einen Blick (0.6.23), dazu Türme, Wachen und Straßen je Fraktion verschieden (E1, 0.6.22), Rückblick zum Vorspulen, Wachen auf Streife (0.6.21), Straßenanschlüsse, Züge und Wappen je Fraktion (0.6.20), eigene Gebäude und Namen für Ferron, Vanta und Kael (0.6.19), Straßen in drei Stufen (0.6.18), Schäden in Stufen und sichtbare Unterversorgung (0.6.17), Versorgung über Außenposten weiterleiten (0.6.16), Aussehen je Ausbaustufe (0.6.15), Aurora-Straßen, sichtbare Treffer und kämpfende Wachen (0.6.14), Rückblick, Warnung und eigene Turmstufen (0.6.13), Überfälle und Abwehr (K2d, 0.6.12), neues Baumenü (0.6.11) und Leute (Z2a, 0.6.10). Wartet auf das Spielen und die Abnahme durch den Inhaber.

## Fertig

| Feature | Dateien |
| --- | --- |
| Ressourcenleiste mit Kurzzahlen (6, ab der ersten Fundstelle 8 mit Titan und Helium; Daten nur im Lager) | `src/game/resources.js`, `src/components/ResourceBar.jsx`, `format.js` |
| Fünf Tabs (Karte, Ring, Truppen, Forschung, Mehr), am PC zwei Spalten | `src/components/tabs.js`, `TabBar.jsx`, `TabContent.jsx`, `src/styles.css` |
| Chip plus Bottom-Sheet, erstes Beispiel "Neuigkeiten" | `src/components/Sheet.jsx` |
| Pixel-Symbole (8 × 8) | `src/components/PixelIcon.jsx` |
| Test-Modus `?dev=1`: Ressourcen geben und leeren | `src/components/DevPanel.jsx` |
| Nur `main` wird auf Vercel gebaut | `vercel.json` |
| Raster 12 × 16 mit Gelände aus dem Seed (Boden, Fels, Kristall, Wasser, Ruine) | `src/game/terrain.js`, `rng.js` |
| Kommandokern plus 6 Gebäude, Stufe 1 bis 10, Bauzeit 30 s bis 8 h, ein Bautrupp, Abbrechen | `src/game/buildings.js`, `build.js` |
| Boden als Pixelbild: Erde, Staub, Seen mit Ufer, Felsen, Berge, Kristalle, Ruinen, Pflanzen; Bodenplatten je Fraktion unter Basen und Außenposten; grobe Bilder für weit weg und den Ring. Test-Modus: "Alter Boden" | `src/render/ground.js`, `groundArt.js` |
| Ringwelt 64 × 600 aus 5 Segmenten mit Gelände, Zielen und 20 Heimatplätzen | `src/game/ring.js` |
| Wege über die Kacheln (Boden 1, Fels und Kristall 6, Wasser 20), Entfernung und Reisezeit (45 s je Kachel), "Weg zeigen" | `src/game/paths.js`, `useOverlay.js` |
| Karte mit Wischen (Nachlauf), Zoom (2 Finger, Mausrad, Tasten), Knöpfe "Meine Basis", +, − | `src/render/camera.js`, `drawWorld.js`, `drawBase.js`, `src/components/WorldMap.jsx` |
| Basis liegt in der Welt, 5 KI-Basen, die übrigen Heimatplätze sind frei | `MapTab.jsx`, `useWorld.js` |
| KI-Basen mit Gelände, Gebäuden und sichtbarem Bauauftrag (simuliert, 15 min je Auftrag), antippbar | `src/game/ai.js`, `SiteSheet.jsx` |
| Ziele antippen: Name, Entfernung, Reisezeit (nur ansehen) | `SiteSheet.jsx` |
| Ring-Tab: ganzer Ring mit Kern, antippen springt zur Stelle | `src/render/drawRing.js`, `RingTab.jsx` |
| Bauen mit 2 Tipps über ein Sheet, Bautrupp-Zeile unter dem Raster | `MapTab.jsx`, `TileSheet.jsx` |
| Lokaler Spielstand mit Version, unlesbare Stände werden gesichert | `src/game/save.js`, `state.js`, `src/components/useGame.js` |
| Test-Modus: Bau sofort fertig, 1 Stunde vorspulen, neue Kolonie, zu zufälliger Stelle, Bildrate anzeigen | `DevPanel.jsx` |
| Figuren laufen durch die eigene Basis (höchstens 24) und durch KI-Basen (je 6), 10 Bilder/s auf eigener Ebene | `src/render/figures/`, `src/components/FigureLayer.jsx` |
| Figuren je Fraktion im Code gezeichnet (D4, seit 0.6.63): Bewohner (2 Varianten), Bauleute, Wachen; Gang in 4 Bildern, Arbeiten, Zielen; doppelt so fein wie die Grafik-Pixel, Dämmerung | `figures/figureArt.js` (Zeichnung), `figures/sprites.js` (`figureSprite`, `paintFigure`, `FINE`), `figures/guard.js` |
| Bautrupp aus 3 Figuren an der Baustelle, Gerüst, Neubau wächst von unten, Funken, Jubel und Lichtblitz beim Fertigwerden | `figures/crowd.js`, `draw.js`, `drawBase.js` |
| Schalter "Figuren" unter Mehr (eigener Speicher-Schlüssel, nicht im Spielstand) | `useFigureSettings.js`, `TabContent.jsx` |
| Test-Modus: vier Fraktions-Looks, einfrieren, 24/100 Figuren, Kampf vorführen, Millisekunden je Bild | `DevPanel.jsx`, `figures/battle.js` |
| Produktion in 10-Sekunden-Schritten, online wie offline gleich, höchstens 8 h Abwesenheit | `src/game/economy.js`, `time.js`, `balance.js` |
| Baukosten in Legierung, Höchstzahlen je Kernstufe, volle Rückgabe beim Abbrechen | `build.js`, `buildings.js` |
| Kristall, Legierung, Credits im Ausgang, Einsammeln über den Haupt-Knopf oder das Lager | `mainAction.js`, `MapTab.jsx`, `StoreSheet.jsx` |
| Bis zu drei Bautrupps (Kern 1, 4, 7) mit eigenem Sheet und eigenen Figuren | `crews.js`, `CrewSheet.jsx` |
| Speicherdepot 2 × 3 mit Vorschau beim Platzieren, Versetzen fertiger Gebäude mit Rückgängig | `useLayoutMode.js`, `drawBase.js` |
| Status je Gebäude, Warnzeichen auf stehenden oder gebremsten Gebäuden, volle Lager markiert | `status.js`, `TileSheet.jsx`, `ResourceBar.jsx` |
| Wirkliche Erzeugung je Gebäude mit Grund, Ausgang in der Rohstoffleiste, Bericht nach einer Pause ab 5 min (`state.away`, freiwilliges Feld im Spielstand) | `actualOutput` in `economy.js`, `src/game/away.js`, `status.js`, `AwaySheet.jsx` |
| Test-Modus: 1 und 8 Stunden weg, Lager füllen, Kern +1 Stufe | `DevPanel.jsx` |
| Pixelbilder für alle Gebäude, im Code gezeichnet (Platzhalter bis Etappe 3); ohne Eintrag erscheint der Buchstabe | `src/render/buildingArt.js`, `BuildingIcon.jsx` |
| Aussehen je Ausbaustufe: Basis samt Kombis vier Bilder (ab 4, 7, 10), draußen drei (ab 3, 5); auch weit herausgezoomt echte Bilder. Test-Modus: "Alles: nächstes Aussehen" | `src/render/stages.js`, `buildingArt.js`, `siteArt.js` (`@1`, `@2`), `drawFarBuilding` in `drawBase.js` |
| Eigene Gebäudeformen je Fraktion (Aurora: `buildingArt.js`), jede Ausbaustufe; KI-Basen zeigen sie auf der Karte. Umschalten: Test-Modus, "Fraktion: Aussehen und Regeln draußen" | `src/render/factionArt.js`, `src/render/factions/` (`ferron.js`, `vanta.js`, `kael.js`, `sites.js` für Stationen), `towerArt.js` (`stationArt`) |
| Straßentürme aller Fraktionen in drei Stufen, ruhig und im Kampf geöffnet (`-open`); Angriffe mit einem Teil unter und einem über den Gegnern (`draw`, `over`) | `src/render/roadTowers.js` (48 × 64 Pixel, 32 je Kachel, seit 0.6.71), `src/render/effects/towerAttacks.js`, `attacks.js`, `strokes.js`, seit 0.6.69 `effects/weapons/` |
| Veredelung: jedes fertige Bauwerksbild doppelt so fein mit Kantenlicht, nach `decay`. Neue Gebäude brauchen nichts Eigenes. Test-Modus: "Einfache Bauten" | `src/render/fine.js` |
| Fundament, Schatten, Mauer mit Lücken an den Straßen und Torpfosten je Fraktion | `src/render/foundation.js`, `drawOuter.js` (`wallGaps`, `drawGates`) |
| Baustellen je Fraktion: Gerüst auf der Karte, Bewegtes auf der Ebene darüber, auch an Stationen und Straßentürmen | `src/render/scaffold.js` (`constructionMovers`) |
| Eigene Gebäudenamen je Fraktion | `src/game/names.js`, `src/components/look.js` (`useLook`) |
| Straßenenden: Platz unter jeder angebundenen Station, Tor in Basis und Außenposten; eine Straße mündet je Bauwerk einmal | `drawOuter.js` (`roadGates`, `drawGates`), `roadArt.js` (`drawYard`) |
| Einfahrten der Stationen je Fraktion und Richtung (vorn, Seite, hinten) mit Gang zum Gebäude, Züge fahren darunter durch. Neue Stationen brauchen nichts Eigenes | `dockArt.js`, `drawOuter.js` (`docksOf`), `movers.js` (`docks`) |
| Unterbrochene Straße (Schadensstufe 3) je Fraktion mit eigenen Trümmern, eigenem Rauch oder Funken, gilt auch im Rückblick | `roadBreak.js`, `roadArt.js` (`tileImage`) |
| Transporter als Züge, Zahl der Fahrzeuge nach Straßenstufe (das schwächste Stück der Strecke zählt) | `src/render/truckArt.js`, `movers.js` (`trucks`) |
| Wappen je Fraktion auf der Ringkarte (mit Legende) und über Basen weit herausgezoomt | `src/render/emblem.js`, `drawRing.js`, `RingTab.jsx` |
| Ressource in der Leiste antippen: Zugänge, Verbrauch und Summe je Stunde nach Gebäudetyp | `economy.js` (`resourceFlow`), `ResourceSheet.jsx` |
| Kühlpumpe auf Wasser: berührende Schmelzen (auch schräg) gewinnen mehr Legierung, Partner leuchten auf der Karte | `economy.js` (`cooling`), `TileSheet.jsx`, `drawBase.js` |
| Fabrikator: Warteschlange für Ausbauten, läuft auch bei Abwesenheit, Nummer am Gebäude, Liste im Trupp-Sheet | `build.js` (`enqueue`), `crews.js` (`startQueued`), `time.js`, `CrewSheet.jsx` |
| Überladungsspule: lädt mit Energie, die nicht ins Lager passt, von Hand zünden (Sheet oder Haupt-Knopf) | `economy.js` (`ignite`), `mainAction.js`, `MapTab.jsx` |
| Baumenü: vier Reiter, Karten, Infofeld mit Wirkung, Verbrauch, Bauzeit, Kombi und Grund einer Sperre | `BuildMenu.jsx`, `src/game/buildInfo.js`, `buildings.js` (`what`, `how`, `group`) |
| Test-Modus: Spule voll laden, Zündung beenden, Reihe leeren | `DevPanel.jsx` |
| Verschmelzen: Arkologie, Großschmelze, Plasmakraftwerk, mit Rahmen auf der Karte, Knopf und Rezept im Gebäude-Sheet, Trennen | `src/game/merge.js`, `buildings.js`, `drawBase.js` (`drawMergeFrame`), `TileSheet.jsx` |
| Test-Modus: Teile eines Rezepts hinstellen (ein Knopf je Rezept) | `DevPanel.jsx`, `devRecipes.js` |
| Bot-Playtest: `npm run playtest -- --days 7 --seeds 1-5` | `tools/playtest/` |
| Dunkle Karte, gemerkt je Kachel: Sichtbar ist zu Beginn, was das eigene Baufeld sieht (10 Kacheln) | `src/game/sight.js` |
| Sonden fliegen selbst gesteckte Wege (höchstens 8 Punkte), decken 6 Kacheln weit auf, werden umgelenkt, angehalten, zurückgerufen, begleitet ("Mitfliegen") und abgeschossen | `src/game/probes.js`, `route.js`, `useRouteMode.js`, `ProbeSheet.jsx` |
| Vier Sondenarten je Fraktion mit eigenem Bild, Lichtsprung und Abwurf | `PROBES` in `src/game/factions.js`, `src/game/flight.js` (Ort je Drohne), `probes.js`, `src/render/probeArt.js`, `src/components/factionText.js` |
| Eigene Wirkung der drei Kombi-Gebäude je Fraktion, Test-Modus "Großschmelze aufladen" | `merge` in `factions.js`, `economy.js` (`effectOf`, `startBurst`), `people.js`, `TileSheet.jsx` (`Melting`) |
| Gegenschlag (nur Aurora) im Sheet des Nests, Test-Modus "Gegenschlag bereit" | `src/game/sortie.js`, `raiders.js` (`raidStrength`), `SiteSheet.jsx` (`Sortie`), `src/render/effects/sortieFight.js` (Marsch und Kampf am Nest) |
| Patrouillen der Kreaturen: eine je neutralem Sektor | `src/game/patrols.js` |
| Eigene Ebene für alles Bewegliche draußen (Sonden, Patrouillen, Schüsse, Trümmer), 10 Bilder/s | `src/render/movers.js`, `MoverLayer.jsx` |
| Wandernder Boss: einer je neutralem Sektor, mit Bau, Trampelpfad, Rast und letzter Sichtung (Karte, Ring, Sheet) | `src/game/boss.js`, `src/render/wildlife.js`, `SiteSheet.jsx` |
| Gift (Boss, Patrouillen, Speien bei Überfällen): Batzen, Tropfen, Aufschlag und Lache in 32 Bildpunkten je Kachel, je Bild einmal gerechnet (0.6.75) | `src/render/effects/venom.js` |
| Kreaturen um jedes Nest, vor einem Überfall sammelt sich das Rudel, danach ist das Nest leer und geschwächt. Test-Modus: "Horde sammelt sich", "Nest gerade leer" | `src/game/nests.js` (Regeln), `src/render/wildlife.js` (Anzeige) |
| Zwei Arten Gegner (Insekten, Bestien) mit je vier Formen und einem Anführer (96 × 96, gewöhnliche 48 × 48, besondere 80 × 80, seit 0.6.74 alle 32 Bildpunkte je Kachel, eigene Farben Gold und Weiß, leuchtender Ring), fünf Posen, Blickrichtung, Treffer- und Sterbebilder (`drawBeast` mit `hit` und `dying`). Test-Modus: "Zum Insekten-Nest", "Zum Bestien-Nest" | `src/render/figures/beastArt.js` (Bilder), `beast.js` (wer welche Form hat) |
| Eigenes Nest je Art, 96 × 96 auf 3 Kacheln, voll und leer (`nestKind`). Boss 112 × 112 auf 3,5 Kacheln, sein Bau 64 × 64; alles 32 Bildpunkte je Kachel ohne Veredelung (0.6.68, `sculpt.js`, `bossArt.js`; ist es auf dem Schirm viel kleiner, kommt die kleine Fassung). Seit 0.6.72 hat der Boss beim Laufen vier Richtungen (`boss-l/r/up` mit Schritten A und B, `bossFacing` in `wildlife.js`). Fallen mehrere Tiere im selben Augenblick, zeigt das Bild sie nacheinander (`staggerFalls` in `effects/raids.js`, Ausgang und Abrechnung unverändert). Bilder für vier besondere Gegner: Skorpion, Brutmutter, Behemoth, Hydra (40 × 40) | `src/render/nestArt.js`, `figures/beastArt.js` |
| Test-Modus: "Zum nächsten Boss", "Zum nächsten Nest", "Rudel sammelt sich", "Boss wecken", "Sonde zum Boss" (`devBoss.js`, stellt `state.bossShift`) (decken dort auf und schalten "Alles in Sicht" ein) | `DevPanel.jsx`, `App.jsx` |
| Ziele (Wrack, Ruinenstadt, Stellung, Bau des Bosses) als Pixelbilder: groß 32 × 32 nah, eigene 16 × 16 weit weg und im Ring | `src/render/siteArt.js` |
| Nebel des Krieges über Unerforschtem: dunkler Schleier in drei Tönen mit 4 Pixeln je Kachel, treibende Schlieren, unregelmäßiger Rand (höchstens etwa 2 Kacheln); neu gemalt wird nur, wo sich etwas ändert | `src/render/fog.js` |
| Ring-Tab mit denselben drei Stufen und den Sonden | `drawRing.js`, `RingTab.jsx` |
| Außer Sicht gedämpft (Entwurf A), KI-Basen im zuletzt gesehenen Stand, ohne Figuren und Patrouillen | `src/render/dim.js`, `sight.js`, `SiteSheet.jsx` |
| Meldung nach einem Abschuss mit Sprung zur Stelle | `MapTab.jsx` |
| Fundstellen: Titan an den Bergen (je Heimatsektor eine, je neutralem eine reiche), Helium-3 (zwei je neutralem Sektor), 3 × 3 Kacheln, Schimmer knapp vor dem gesehenen Land, Meldung beim Entdecken | `src/game/lodes.js`, `src/render/drawOuter.js`, `MapTab.jsx` |
| Stationen (Titanmine, Heliumsammler) bauen, ausbauen, aufgeben; Sheet an der Fundstelle | `src/game/stations.js`, `supply.js`, `LodeSheet.jsx` |
| Straßen: Vorschlag wird ganz gezeigt, mit Finger oder Maus verbiegen (Punkt antippen löscht), bauen lassen, stückweise abreißen | `src/game/roads.js` (`planRoad`, `insertPoint`), `MapTab.jsx`, `WorldMap.jsx`, `LodeSheet.jsx` (`RoadSheet`) |
| Straßen stückweise auf Stufe 2 und 3 ausbauen, mit eigenem Aussehen je Stufe und Fraktion | `src/game/paving.js`, `roads.js` (`roadLevel`, `paceOf`), `LodeSheet.jsx` (`Paving`), `roadArt.js` |
| Die Leute des Bautrupps laufen aus dem Baufeld hinaus, arbeiten draußen und kommen dort wieder herein (nur Anzeige, `crowd.js`); Transporter pendeln auf den Straßen; alles auch im Ring-Tab | `src/render/movers.js`, `drawOuter.js`, `drawRing.js` |
| Nachtbetrieb mit Helium und Fernsonde | `time.js`, `ResourceSheet.jsx`, `probes.js` |
| Außenposten gründen, bauen, versorgen, aufgeben; Bodenplatten, Bilder, Ring-Übersicht | `src/game/outposts.js`, `places.js`, `supply.js`, `src/render/drawOutposts.js`, `src/components/Outposts.jsx` |
| Versorgungskette: Straße von einem Außenposten aus weiterführen, Weg zeigen, Transporter je Teilstrecke, Kisten am Umschlagplatz; Test-Modus "Versorgungskette" | `roads.js` (`roadLegs`, `behind`, `planRoad` mit `from`), `stations.js` (`relayTargets`, `targetName`), `movers.js` (`supplyLegs`), `Outposts.jsx` |
| Versorgung draußen anzeigen: Bedarf, was ankommt, wann wieder voll; Übersicht im Lager, Kasten in Leitstand, Station und Turm; Test-Modus "Straße unterbrechen", "Stromausfall" (bis 0.6.60 "Energie leer") | `src/game/supplyInfo.js` (nur Auskunft), `Supply.jsx`, `supplyLedger` in `economy.js`, `towerSource` in `towers.js` |
| Eigene Regeln draußen je Fraktion: Türme, Wachen, Straßen, Preise. Umschalten im Test-Modus samt Regeln, die Vorschau zeigt, wo ein Turm trifft | `src/game/factions.js` (alle Werte), `guns.js` (wie sie treffen), `src/components/fightText.js` (Erklärungen), `raiders.js` (`towerHits`) |
| Überfälle der Streuner, Straßentürme, Streife, Unterbrechungen, "Trupp schicken" | `src/game/raiders.js`, `towers.js`, `roads.js` (`isLinked`, `isConnected`) |
| Knopf mit Schild: Übersicht der Überfälle, Turm setzen mit laufender Vorschau, Turm-Sheet, Wachen einsetzen, Meldung nach Überfällen | `src/components/Raids.jsx`, `MapTab.jsx`, `WorldMap.jsx` |
| Straßen, Transporter und Straßentürme je Fraktion (gespielt wird Aurora, die anderen drei über den Test-Modus); ohne Verbindung zur Basis erlischt die Straße | `roadArt.js` (`drawRoadTile`), `towerArt.js`, `siteArt.js` |
| Kampf live und im Rückblick: Streuner fallen einzeln und lösen sich auf, Bruch des Ziels, danach Abzug; Speisalven, Risse und Ruß; die Karte läuft beim Rückblick mit | `effects/drawBattle.js`, `effects/raids.js` (`groupAt`, `fallen`, `engaged`, `squadAt`) |
| Geschütze im Außenposten drehen sich in 16 Richtungen, je Fraktion eigener Sockel und Kopf; ohne Feind suchen sie die Umgebung ab. Ein neues drehbares Gebäude braucht Sockel und Kopf in `bigTowers.js` und einen Eintrag in `SHAPES` und `extras.aimed` | `render/aimedArt.js`, `effects/aim.js` (`paintAimed`, `idleTurrets`), `drawBase.js` |
| Beschriftung im Rückblick: Welle und Kraft, Ziel in Klammern, Namen der feuernden Abwehr, Schaden in Prozent, ein Satz zum Geschehen | `drawBattle.js` (`aimMark`, `defenderMark`), `ReplayBar.jsx` (`replayPhase`) |
| Violetter Rest im Kraftbalken nach jedem Schlag aus dem Versteck | `effects/raids.js` (`ambushesAt`), `drawBattle.js`, `ReplayBar.jsx` |
| Eigene Angriffsbilder je Fraktion für Straßenturm, Geschütz und Wachen | `effects/attacks.js` (`ATTACKS`) |
| Wachen gehen im Außenposten ihre Runde, laufen die gewählte Straße ab oder gehen zu Hause um ihr Haus. Dieselben Figuren kämpfen | `effects/patrol.js` (`guardSpots`, `homeSpots`), `figures/guard.js` (`paintGuard`), `movers.js` (`guards`), `drawBattle.js` (`squadMovers`) |
| Streuner mit Kraftbalken, Feuer der Abwehr, Krater, Rauch, Risse, zwei Leute flicken, Transporter stauen sich; weit weg und im Ring Zeichen (antippen springt hin), Punkt am Ring-Tab | `src/render/effects/`, `towerArt.js`, `movers.js`, `drawRing.js` |
| Rückblick: vergangene Überfälle auf der Karte abspielen, Regler, Tempo 1/2/4-fach, Nochmal, Nächster | `raiders.js` (`raidLog`), `render/effects/raids.js` (`replayAt`, `replayElapsed`), `ReplayBar.jsx`, `MapTab.jsx` (`playRaid`) |
| Warnung 30 min vor der Ankunft auf der Karte, Punkt am Karten-Tab, am PC auch als Browser-Meldung (Mehr) | `raiders.js` (`raidWarning`), `useRaidAlarm.js` |
| Schäden in vier Stufen und Unterversorgung als Filter über jedes fertige Bild (jede Ausbaustufe, Fraktion, Kombi) | `src/render/decay.js`, eingehängt in `drawSite`, `drawBuilding`, `drawFarBuilding`, `drawRoadTile` |
| Zustand, Heilen, Reparieren; Anzeige mit "Trupp schicken" in allen Fenstern | `src/game/condition.js`, `repairs.js`, `src/components/Condition.jsx` |
| Plasmaturm und Wachstube in der Hauptbasis, Verbrauch, Verteidiger, Weg des Nests zur Basis | `src/game/homeguard.js`, `buildings.js`, `economy.js` (`homeSupply`) |
| Angriff auf die Hauptbasis: Stärke, Treffer, geraubte Legierung, bester Turmplatz | `src/game/raiders.js` (`homeEffect`, `bestHomeSpot`, `raidTheft`) |
| Kämpfe Tier für Tier: eigene Lebenspunkte (gewöhnlich 1, besonders 4, Anführer 5 Anteile der Stärke), Ziele je Kampfart, breite Aufstellung, Sterbebild je Tier | `src/game/pack.js`, `src/render/effects/drawBattle.js`, `raids.js` |
| Wege um Wasser für Gegner, Wachen, Bautrupps, Reparaturteams und Patrouillen; eigene Straßen sind Brücken | `src/game/dry.js`, `paths.js`, `src/render/lanes.js` |
| Test-Modus: Türme sofort (bis zur Höchstzahl an den besten Stellen, dazu die Wachstube), Nest greift Basis an (in höchstens 80 s da), Basisangriff ansehen und Horde auf Basis ansehen (danach liegt ein Rückblick bereit). Alle heben den Kern auf 5 | `DevPanel.jsx` |
| Test-Modus: Streuner jetzt, Überfall in 25 min, Überfall zum Ansehen (baut Außenposten, Geschütze, Wachstube und Turm dazu, danach liegt ein Rückblick bereit), Horde zum Ansehen (dasselbe mit der stärksten Welle, möglichst mit Durchbruch), Straße oder Station beschädigen, Alles beschädigen (auch die Hauptbasis), Alles reparieren ("Bau sofort fertig" gilt auch für Türme und Trupps) | `DevPanel.jsx` |
| Leute: Wohnplätze, Zuzug, Essen und Trinken, Truppgröße und Bauzeit; Knopf und Sheet "Leute" | `src/game/people.js`, `src/components/PeopleSheet.jsx` |
| Es gibt nur Bewohner als Figuren: Sie werden zum Bautrupp, gehen hinaus und kommen zurück; Wachen im Außenposten | `figures/crowd.js` (`figureShares`, `assignCrews`), `movers.js` |
| Effekte an Gebäuden der eigenen Basis: Betrieb, Verstärkung durch die Zündung, Kombi-Wirkungen, Kühlung, Warteschlange | `src/render/effects/buildingEffects.js` |
| Test-Modus: Alle Effekte ansehen (baut alle drei Kombi-Gebäude fertig, volle Spule), Ohne Gebäude-Effekte | `DevPanel.jsx`, `useFigureSettings.js` |
| Test-Modus: +5 Leute, Wohnplätze füllen, Nahrung leer | `DevPanel.jsx` |
| Test-Modus: Außenposten sofort, entfernen, Versorgung 60 % und 30 % | `DevPanel.jsx` |
| Test-Modus: Fundstellen aufdecken, Draußen abreißen, 12 Stunden weg ("Bau sofort fertig" gilt auch draußen) | `DevPanel.jsx` |
| Test-Modus: Alles aufdecken, Karte wieder dunkel, Sonde sofort am Ziel, Sonde unverwundbar, Schussfelder zeigen, Alles in Sicht, Segment andocken | `DevPanel.jsx` |
| Testliste im Test-Modus: offene Punkte aller nicht abgenommenen Versionen abhaken, Notizen, Leiste beim Spielen, Schritte direkt auslösen, der nächste Knopf leuchtet, "Ergebnis kopieren". Haken liegen unter eigenem Schlüssel im Browser, nicht im Spielstand | `src/testList.js` (Punkte, bei jeder Version pflegen), `TestList.jsx`, `useTestList.js`, `testGuide.js` (auslösen, springen, leuchten), `testReport.js` |
| Felsen räumen und Wasser zuschütten in Hauptbasis und Außenposten, je Fraktion eigen, mit Wiederherstellen; Test-Modus: Räumen sofort fertig, Gelände zurücksetzen | `src/game/clearing.js`, `factions.js` (`terrain`), `src/components/Clearing.jsx`, `src/render/clearing.js` |

## Rückmeldung zu F1a und Nachbesserung (0.6.78)

Vom Inhaber bestanden: eigene Basis unverändert, „keine Drohne frei“. Nachgebessert:

- Wie viele Neubauten gleichzeitig gehen (`siteRoom` in `src/game/swarm.js`: je 2 Drohnen, die nicht schon bauen) steht am Hauptknopf, im Baumenü und im Schwarm-Blatt.
- Die Anbau-Regel (nur direkt an Gebäuden, Bohrer auf jedem Fels) steht im Baumenü und beim Platzieren und Versetzen.
- Drohnenstock mit Brutkammer und Kokon, Schlüpfen mit derselben Drohnenfigur wie in der Basis, 32 Pixel je Kachel (`brood` in `src/render/effects/buildingEffects.js`).
- Offen: Bauanimationen und das Aussehen der bauenden Drohnen liegen beim Thread „Bauanimationen aller Fraktionen neu zeichnen“.

## Regeln der Probekolonie Ferron (F1a, 0.6.76)

Erste von drei Etappen (Plan: FRAKTIONEN-PLAN.md Abschnitte 9 und 13 in den Projektdateien). F1b (Ableger) und F1c (Serie, Bots) erst nach Abnahme von F1a. Nur im Test-Modus: "Probekolonie Ferron starten", "Zurück zur eigenen Basis", "Probekolonie löschen", "+10 Drohnen".

- **Getrennt von der eigenen Basis:** `state.trial`, eigener `localStorage`-Schlüssel (`…-save-probe`, `…-save-aktiv` merkt, wo man ist). Ohne `?dev=1` lädt immer die eigene Basis. Die eigene Basis holt beim Zurückwechseln höchstens wie nach einer Abwesenheit nach. In der Probe sind "Neue Kolonie" und die Fraktionsknöpfe gesperrt.
- **Eigene Wirtschaft nur mit `trial`:** `economyOf(state)` in `factions.js`. `faction = ferron` allein (Test-Schalter) ändert an der Wirtschaft nichts.
- **Start:** Kern, ein fertiger Drohnenstock (2 × 2, am Kern), 4 Drohnen, 240 Legierung. Kern bis Stufe 5.
- **Fehlt:** Wohnturm, Hydrokultur, Wasserrecycler, Fabrikator, Nahrung und Wasser.
- **Drohnenstock** (`hive`, nur hier): Grundkosten 20, Höchstzahl 2 × (1 + Kern ÷ 3), Plätze 4 + je Stock 6, 8, 10, 12, 14 … (`HIVE_ROOM`).
- **Arbeit ohne Einteilen:** Reaktor, Bohrer, Schmelze brauchen 1 Drohne je Stufe (Kombis je Teil), Stationen ebenso. Verteilt in dieser Reihenfolge; fehlen Drohnen, läuft der letzte Betrieb anteilig. Betriebe brauchen doppelt so viel Energie, dafür doppelt so viele Reaktoren.
- **Bauen:** Jede Baustelle bindet 2 Drohnen (auch Ausbauten und Aufträge draußen). Neubauten brauchen keinen Trupp, Ausbauten und Aufträge draußen wie bisher einen. Bauzeit fest × 1,3. Gebaut werden kann, solange 2 Drohnen nicht schon auf Baustellen stecken; notfalls kommen sie aus den Betrieben, die Schmelze zuerst.
- **Anbauen:** Ein Neubau und ein versetztes Gebäude in der Basis berühren ein Gebäude, auch schräg. Bohrer nicht. Die erlaubten Stellen sind auf der Karte markiert.
- **Nachwuchs:** Unter 16 Drohnen je freier Drohne 30 je Stunde, darüber 2 + 0,25 je freier Drohne. Jede kostet 15 Legierung aus dem Lager, ganz beim Schlüpfen. **Abweichung vom Plan:** Auch ohne freie Drohne schlüpfen 2 je Stunde, sonst käme eine Kolonie mit lauter besetzten Betrieben nie mehr weiter (es gibt kein Abreißen).
- **Dateien:** `src/game/swarm.js`, `factions.js`, `state.js` (`createTrial`), `components/SwarmSheet.jsx`, `Slowed.jsx`, `useGame.js`, Tests `tests/unit/swarm.test.js`.
- **Noch nicht:** Startpunkte "Kern 3/5 mit Vorrat", Ableger, Serienausbau, Bots für Ferron, Kernrechner, Fraktionswahl.

## Regeln für die Anzeige von Kraftwerk und Gegenschlag (0.6.55)

- Rückmeldung des Inhabers: keine gleichen Striche in anderer Farbe. Kraftwerk und Reaktor haben je Fraktion eine eigene Form (`CORE`, `CHARGE`, `LINK` in `buildingEffects.js`): Aurora Lichtkäfig und Ladekranz, Ferron schlagende Wabe und füllende Zellen, Vanta Strudel aus Schatten und wachsende Kristalle, Kael Dampfventile, Warnlicht und Lampensäule. Energie zu anderen Gebäuden ist immer etwas, das unterwegs ist (Würfel, Drohnen, Schatten, Fässer), nie ein Strahl.
- Gegenschlag: Die Wachen bleiben am Nest nie still stehen. Tiere schlüpfen aus dem Maul, stürmen an, manche beißen (Schild leuchtet kurz), alle fallen. Reine Anzeige, das Ergebnis steht beim Start fest.
- Test-Modus: „Wache ist am Nest“ setzt laufende Gegenschläge ans Ziel. „Wassergraben“ baut Wasser mit einer Lücke um die Gebäude der Hauptbasis und reißt die Plasmatürme ab, „Gelände zurücksetzen“ nimmt das Wasser weg.

## Angriff am Ziel und Ladeanzeige (0.6.56)

- Sind Überlebende durch (`leavers` in `drawBattle.js`), laufen sie auf dem Weg und dann um Wasser herum (`biteRoute`, `dryWays`) zu ihrem Bissen und denselben Weg zurück. Nie in gerader Linie, außer Flieger. Ein Test prüft, dass niemand nass wird oder springt.
- Die Ladung im Gebäudebild sitzt an der Stelle aus `chargeCore` (`buildingArt.js`). Wer eine Fraktion mit anderem Spulenschacht zeichnet, trägt ihn dort ein.

## Licht und Power-Modus (D3, 0.6.60)

Reine Anzeige, Spielstand und Regeln unverändert. Code: `src/render/light.js` (Karte), `src/render/effects/powerLights.js` (bewegte Ebene), Plan in `DESIGN-PLAN.md` unter D3.

- **Dämmerung:** ein kleines Lichtbild (ein Punkt je zwei Grafik-Pixel) wird je Zeichnen der Karte einmal mit ihr multipliziert. Weit herausgezoomt (unter 12 px je Kachel) milder. Seit 0.6.61 in der vom Inhaber gewählten Stärke „Abend“: tiefere Dämmerung, Lichter 1,4-fach (`GAIN`) und ihr farbiger Schein obenauf (`BLOOM`).
- **Lichter:** Gebäude aller Basen (Fenster werden obenauf noch einmal gezeichnet), Laternen auf den Mauerecken, angebundene Straßen, Stationen, Straßentürme, Nester, Kristalle, Leuchtpflanzen (erst ab 16 px je Kachel). Nur auf erforschtem Land.
- **Je Fraktion eigen:** Aurora runde Scheiben, Ferron Waben, Vanta zerfranste Flecken (etwas schwächer), Kael eckige Flutlichter.
- **Versorgungsmangel und Schaden:** Ohne Energie, Wasser, Nahrung oder Kristall bleibt ein Bau dunkel, unversorgte Außenposten ebenso, beschädigte Bauten leuchten schwächer. Neue Bauten brauchen nichts Eigenes.
- **Beim Bauen und Planen** (Umriss, Straße, Wachsicht, neuer Posten) gibt es keine Dämmerung.
- **Power-Modus:** Beim Zünden wird die Basis kurz dunkel, das Licht läuft mit der Druckwelle wieder an und pulsiert (Aurora Ringe, Ferron Herzschlag, Vanta Flackern, Kael reihum und zwei Suchscheinwerfer). Stoßbetrieb lässt die Großschmelze leuchten.
- **Ohne Strom (0.6.61):** Gebäude mit Status `energy` bekommen auf der bewegten Ebene einen blinkenden Blitz (dunkel werden sie im eigenen Bild, `decay.js`) (`render/effects/noPower.js`), auch bei ausgeschaltetem Licht; die Laternen der eigenen Basis glimmen rot. Test-Modus „Stromausfall“ setzt `state.blackout`: Niemand liefert Energie. Das alte „Energie leer“ zeigte nichts, weil die Reaktoren im selben Schritt nachlieferten.
- **Laternen (0.6.62):** Es leuchtet das Licht im Eckpfosten der Mauer selbst (`POST_LAMP` und `postCorners` in `foundation.js`). Wer einen Pfosten umzeichnet, passt `POST_LAMP` an. Regel des Inhabers: nichts darf wie aufgeklebt aussehen.
- **Schalter:** „Licht: an/aus“ im Tab Mehr, „Ohne Licht“ im Test-Modus (beides derselbe, bleibt gespeichert).
- **Tempo:** Das Licht kostet im Browser ohne Grafikkarte etwa 3 ms je Zeichnen der Karte (Ansicht Pixel 7). Auf einem echten Gerät nicht gemessen, das macht der Test des Inhabers.

## Kein Weg durchs Wasser (0.6.58)

- Ursache der wiederholten Fehler: Der Test-Graben konnte rundum zu sein (Gebäude bis zum Rand ließen keine Lücke). Dann ging die Horde geradeaus durchs Wasser.
- `homeRaid` nimmt das nächste Gebäude, das trocken erreichbar ist (`wayInside`). Geht von der Ankunftsseite keins, kommt die Horde dort an, von wo es trocken weitergeht (`openGround`, `wayHome` mit `goals`). Geradeaus durchs Wasser nur, wenn **alle** Gebäude eingeschlossen sind.
- `leavers`: Bissplätze nur, wo man vom Wegende trocken hinkommt (`dryAround`), die Bahn neben dem Weg nur so breit wie trocken (`room`), Wege von Kachelmitte zu Kachelmitte.
- Der Graben liegt in `src/components/moat.js`; `tests/unit/moat.test.js` prüft jedes Tier über den ganzen Rückblick. Neue Bewegungen dort mit prüfen.
- Aurora-Wachstube, Lager und Schmelze (`buildingArt.js`): helle Stahlfarben der Fraktion, keine Holz- oder Ziegeltöne.
- Die allgemeine Notiz der Testliste gilt nur für die neueste Listenversion (`freshNote`).

## Wasser, Zeichenkosten und Boden (0.6.57)

- `wetness` wird nach dem Gelände (`world.terrain`) gemerkt, nicht nach dem Welt-Objekt. Die Oberfläche reicht Kopien der Welt herum, sonst wird die ganze Karte in jedem Bild neu gerechnet (war das Ruckeln beim Hordenangriff).
- Beim Zeichnen nie `dryWays`/`flood` über die ganze Welt je Tier aufrufen, dafür gibt es `nearWay` (nur die Umgebung).
- `wayInside` darf vier Kacheln weit ums Baufeld herum ausholen, damit Wasser am Rand die Horde nicht einsperrt.
- Unter Gebäuden liegt keine Platte mehr, nur ein Schatten am Fuß (`drawShadow`). Bauten im Wasser stehen weiter auf Stegen.

## Regeln für die Leute

- `people = { staff, arrivalMs, hungry }`. Wohnplätze: Kern 1 sechs, je Kernstufe zwei mehr, dazu `HABITAT_ROOM` je Wohnturm. Eine Arkologie zählt vier Türme. Im Ausbau gilt die alte Stufe.
- Alle Leute bauen. Truppgröße = Leute durch Zahl der Trupps, mindestens 2. Sie bestimmt die Bauzeit (`TEAM_TIME`): 2 Leute doppelt so lang, 16 normal, 40 gut halb so lang. Gilt für alles zu Hause und draußen, nicht für den Anmarsch.
- Bauzeiten immer über `teamMs` (bzw. `upgradeEnd`). Die Dauer steht beim Start fest (`buildMs` am Gebäude), aus der Warteschlange beim Nachrücken.
- Je Kopf und Stunde 4 Nahrung und 2 Wasser, in der Arkologie von Aurora und Ferron ein Viertel weniger Nahrung. Erst die Basis, dann die Außenposten.
- Alle 10 min zieht jemand ein, solange Platz ist und niemand hungert, auch offline. Bei Hunger oder Durst dauern neue Bauten 1,5-mal so lang (zusammen höchstens 2,5-mal). Niemand geht weg oder stirbt.
- Figuren: so viele wie Leute, höchstens 24. Je Baustelle 3, ab 16 Leuten je Trupp 4, ab 28 fünf. Wer draußen zu sehen ist, fehlt zu Hause. Je Außenposten gehen 2 Wachen Streife, die Zahl der Leute sinkt dadurch nicht.
- Spielstand Version 9 (`people`, `buildMs`). Beim Übernehmen sind alle Wohnplätze belegt, laufende Aufträge behalten ihr Ende.
- Bot-Playtest 14 Tage, Seeds 1 und 2, mit Außenposten: Hunger in höchstens 1 % der Besuche, Kernstufe höchstens eine neben 0.6.9.

## Regeln für Außenposten

- Höchstens 3 (Kern 5, 7, 9), Kosten 2.500 / 5.000 / 9.000 Legierung und 150 / 300 / 600 Titan, 10 min plus Anmarsch. 8 × 8 Kacheln in einem neutralen Sektor, alles gesehen, mindestens 40 Kacheln Boden, Mitte frei, 2 Kacheln Abstand zu Zielen, Fundstellen, fremden Baufeldern und anderen Posten, keine Straße darunter.
- Gebäude: Leitstand (Stufe höchstens 3, 4, 5 bei Kern 5, 7, 9), Geschütztürme (2, ab Leitstand 3 drei, ab 5 vier), eine Wachstube. Kein Gebäude über dem Leitstand. Gebaut mit den Trupps von zu Hause, mit Anmarsch. Keine Warteschlange.
- Versorgung 25 bis 100 %: mit Straße und vollem Lager +60 Punkte je Stunde, sonst -15. Turm 6 Energie, Wachstube 10 Nahrung (Ferrons Drohnen 6 Energie) je Stunde mal `LOW[Stufe]`, nach Basis und Stationen.
- Die Anzeige rechnet nichts Eigenes: Bedarf aus `outpostUse` und `stationUse`, Angekommenes aus dem vorgerechneten nächsten Schritt. Die Zeit bis voll zählt die Unterbrechung und das Absinken bis dahin mit. Fehlt ein Rohstoff im Lager, steht dort keine Zeit, sondern was fehlt.
- Abwehr = Summe der Stärke je Turm und Wache (`strengthOf` in `guns.js`), mal Versorgung. Gegen Überfälle zählt, was sie auf dem Weg treffen (siehe "Regeln je Fraktion").
- Je Außenposten eine Station mehr. Sicht 8. Aufgeben: halbe Gründungskosten zurück, laufende Bauten voll.
- Kette: Versorgung und Fracht laufen durch jeden Außenposten und jede Station hindurch (Lager bleibt nur zu Hause). Ist ein Stück unterbrochen oder ein Posten aufgegeben, trifft es alles, was keinen anderen Weg hat. Schlecht versorgte Posten leiten trotzdem voll weiter.
- Eine Straße "von hier" hält Abstand zu vorhandenen Straßen, sonst ginge die Versorgung am Posten vorbei. Zu schon Verbundenem entsteht ein zweiter Weg, der bei Überfällen einspringt.
- Orte: Hauptbasis (id 0) und Außenposten sind gleich aufgebaut (`places.js`). Wirtschaft, Lager, Verschmelzen, Warteschlange und Kühlung kennen nur die Hauptbasis.
- Seit Spielstand Version 8 (`outposts`, `supply`).
- Bot-Playtest 14 Tage: Die Stufen zu Hause liegen ähnlich, mit Außenposten ist der Kern teils eine Stufe später. Die investierte Legierung zu Hause liegt bei einigen Bots 20 bis 30 % niedriger (Gründung plus Ansparen). Preise nach dem Test mit dem Inhaber prüfen.
- Noch offen: schwere Waffen (K2f).

## Regeln für Überfälle

- Ab Kern 5, nach der Übernahme eines alten Stands erst nach 24 h. Ziel ist, was draußen steht: Straßen, fertige Stationen, Außenposten. Es kommen das nächste Nest und alle Nester bis 20 Kacheln (Vanta 14), jedes alle 6 h (Vanta 8, `road.pause`), auf dem kürzesten Weg, 4 s je Kachel. Kein Zufall, die Vorschau rechnet genau wie der Überfall.
- Einzelwesen: Die Summe der Lebenspunkte ist die Stärke, kein Schaden verpufft, deshalb ändert sich nicht, ob die Abwehr hält. Strahl (Aurora) hält die Großen fest, Schwarm und Drohnen (Ferron) beißen zuerst die Kleinen, Hinterhalt und Meuchelstich (Vanta) treffen das Stärkste, Granate (Kael) trifft sechs Tiere rund um die vordersten. Speien (Reichweite) und Wucht der Besonderen zählen nur, solange sie leben. Die Zahl der getroffenen Bauwerke richtet sich nach den Überlebenden (je zwei eines).
- Wasser: Wer nicht fliegt (nur `stecher` und `schwinge` fliegen), geht darum herum (`wetness`, `tilePath` mit Wasserkarte, `dryReach`). Nur wenn kein trockener Weg existiert, führt er hindurch. Welche Nester angreifen, entscheidet weiter die Entfernung ohne Rücksicht aufs Wasser. Um Nester ist im Umkreis von 5 Kacheln das Wasser trockengelegt.
- Wellen (`WAVES`, `WAVE_ORDER`): Jedes Nest schickt im Wechsel Rudel (16 Streuner, 1,1-fach), Spähtrupp (6, 0,7-fach), Rudel, Horde (30, 1,7-fach), je Nest versetzt, nie zuerst eine Horde. `raidWaves` zählt je Nest mit. Draußen schafft ein einzelner Verteidiger höchstens 60 % eines Rudels und 40 % einer Horde, bei Aurora das Anderthalbfache (`solo` in `WAVES` und `factions.js`, `soloOf`). Zu Hause gilt das nicht.
- Grundstärke 10 × Kernstufe, dazu 4 % je Station und Außenposten bis höchstens 40 % (`raidStrength(state, raid)`), weniger bei befestigter Straße. Türme und Wachen schaden je nach Fraktion verschieden, mal Versorgung. Reicht es, passiert nichts.
- Sonst nimmt das Ziel Schaden, siehe "Regeln für Schäden". Ein Außenposten verliert dazu 10 Punkte Versorgung.
- Verbunden: `isLinked` heißt, die Straße liegt; `isConnected` heißt, sie ist gerade frei.
- Straßenturm: ab Kern 4, höchstens Kern minus 3 (mal Anteil der Fraktion), Grundpreis 150 Legierung und 20 Titan, 2 min plus Anmarsch, höchstens 2 Kacheln neben Straße oder Station, Sicht 6. Jeder Turm hat eine eigene Stufe, höchstens die halbe Kernstufe (aufgerundet, bis 5). Ausbau 300, 600, 1.050, 1.800 Legierung und 40, 80, 140, 240 Titan, 4 bis 30 min; so lange schießt er mit der alten Stufe. Abriss gibt die Hälfte von allem zurück.
- Versorgung des Turms: die des besten Außenpostens an seiner Straße, nur mit Stationen 100 %, ohne Verbindung zur Basis 25 %.
- Wachen: "Posten" oder eine der angeschlossenen Straßen (12 Kacheln vom Posten aus, +4 je Stufe), wirkt nach 5 min (`sendGuards`, `roadsFrom`, Felder `duty`, `beat`, `beatWas`, `beatAt` am Gebäude). Ferron wählt am Leitstand, deckt aber immer auch den Posten. Zur Wahl stehen der Weg zur Basis und je eine Straße zu jedem Ort, der ohne Umweg über andere Orte am Posten hängt. Fehlt die gewählte Straße, gilt die zur Basis. Ohne Wachstube laufen im Posten nur Bewohner ohne Waffe. Test-Modus: "Wachen sofort".
- Abwehren bringt nichts, weder draußen noch zu Hause.
- Zeit und Herkunft zeigt die Übersicht nur, wenn man das Nest gesehen hat. In den letzten 30 min vor der Ankunft kennt man die Zeit immer.
- Rückblick: Die letzten 6 Überfälle liegen mit Weg, Schaden und Verteidigern im Spielstand (`raidLog`). Abgespielt wird nur, was im gesehenen Land lag. Er beginnt rund 4 s vor dem ersten Schuss und schließt sich 6 s nach dem Ende. Angesehen (zu Ende, geschlossen oder weitergeschaltet) heißt weg (`markSeen`, Feld `seen`), Ungesehenes bleibt höchstens 24 h. Angriffe von Spielern sollen später länger bleiben. Kurze Kämpfe laufen langsamer ab, bis 2,2 s je Kachel (`replayTile`). Der neueste kommt zuerst, nur Überfälle der jetzigen Fraktion (`replays`).
- Meldung bei geschlossenem Spiel gibt es im Browser nicht. Mit der App (Capacitor, Etappe 9) lassen sich Überfälle beim Schließen als lokale Benachrichtigung vorplanen, ohne Server.
- Wachen sind heute Bewohner. Sobald es Armeen gibt (Etappe 4), stehen dort Soldaten.
- Neue Gebäude, auch Kombis, brauchen für jede Nummer aus `stageCount` ein eigenes Bild; ein Test prüft das. Ab wann ein Bild wechselt, steht nur in `stages.js`. Bilder kommen immer über `buildingSprite`, `drawSite` oder `drawRoadTile`.
- Werte für Türme, Überfälle und Straßen kommen aus Funktionen mit `state` (z. B. `towerCost`, `raidStrength`, `roadTileCosts`, `towerArt`), damit sie je Fraktion verschieden sein können. `towerArt(look, tower)` und `drawRoadTile(ctx, style, …)` bekommen das Aussehen als Parameter. Grundwerte stehen in `balance.js`, Abweichungen in `factions.js`.
- Seit Spielstand Version 10 (`roadTowers`, `raids`, `cuts`, `raidPeace`, `raidNews`), Version 11: `roadTowers[].lvl`, `raidLog`, `raidWarned`. Türme aus Version 10 behalten die Stufe, die sie vom Leitstand hatten.
- Bot-Playtest 14 Tage (0.6.27), eine Welt, sorgfältiger Bot (abgewehrt/durchgekommen, mit Hauptbasis): Aurora 60/38, Ferron 81/57, Vanta 66/30, Kael 70/22. Stationen leisten dabei 97 bis 99 %.
- Bot-Playtest 14 Tage (0.6.17): ganz ohne Abwehr sind Stationen 8 bis 10 % der Zeit unterbrochen und leisten im Schnitt 87 %, mit Abwehr höchstens 4 % und 99 bis 100 %.

## Regeln für die Verteidigung der Hauptbasis

- Plasmaturm (2 × 2, 120 Legierung, seit 0.6.66) und Wachstube (2 × 2, höchstens eine) gibt es zu Hause ab Kern 4. Ein großer Turm hat die Kraft, die Kosten und den Energieverbrauch von drei früheren (`power: 3` in `buildings.js`, Verbrauch 18 je Stunde). Höchstzahl der Türme ist ein Drittel der früheren, aufgerundet: ab Kern 4 Aurora 1, sonst 2; ab Kern 9 Aurora 2, Ferron und Kael 4, Vanta 3. Stufe höchstens die Kernstufe. Reichweite und Art des Angriffs, Wachen kommen wie draußen aus `factions.js`. Kael auf Fels: Die Kachel mehr Reichweite gibt es ab zwei Kacheln Fels.
- Übernahme alter Stände (Spielstand 18 auf 19, `greatTowers` in `save.js`): Aufträge an Türmen werden erstattet, je drei fertige Türme (ein Rest auch) werden einer mit höchster Stufe und bestem Zustand, so nah am alten Feld wie möglich. Ohne Platz kommt alles aus der Gruppe zurück. Einmaliger Hinweis (`notice.towers`). Ein Vorschlag für den besten Platz steht nicht darin, anders als im Plan.
- Ein Turm braucht 6 Energie je Stunde × `LOW[Stufe]`, die Wachstube Nahrung. Fehlt etwas, sinkt die Kraft anteilig, nie unter 25 % (`homeSupply`).
- Wachen decken das ganze Baufeld. Ferron hat keine Wachstube, dort starten Drohnen vom Kern (zwei Stufen darunter). Bei Kael stellt jede Arkologie eine Miliz.
- Ab Kern 5 greift das nächste Nest alle 12 h (Vanta 16) die Hauptbasis an, nach der Übernahme eines alten Stands und bei neuen Kolonien frühestens nach 24 h. Schlüssel `home/<Nest>`, eigene Uhr und eigene Wellen. Der Weg ist fest und endet am nächsten Gebäude. Steht nur der Kern, kommt niemand.
- Stärke 8 × Kernstufe² × `lure` der Fraktion × Welle. `lure` (Aurora 1,5, Ferron 1, Vanta 0,6, Kael 1,8) gleicht aus, dass volle Türme je Fraktion verschieden viel leisten.
- Ein Durchbruch trifft bis zu 2, 5 oder 8 Gebäude im Umkreis von 8 Kacheln, alle voll, nie den Kern. Zerstört wird nichts. Beschädigte Gebäude leisten und verbrauchen weniger, Lager und Wohnplätze bleiben.
- Ein Durchbruch raubt 24 × Kernstufe² × Welle × Anteil der Überlebenden an Legierung, höchstens ein Viertel des Lagers (`raidTheft`). Abwehren bringt nichts.
- Versetzen, Verschmelzen und Trennen heilen nicht: Das neue Gebäude übernimmt den schlechtesten Zustand (`carryWear`).
- Seit Spielstand Version 16 (`homeSupply`).
- Bot-Playtest 14 Tage (0.6.31), drei Welten, sorgfältiger Bot: Mit Türmen hält er 94 bis 100 % der Angriffe. Rein nach investierter Legierung lohnt sich das bei Aurora und Kael nicht mehr als ohne Türme, bei Ferron und Vanta kostet es rund 7 % (die Türme selbst). Auch dreimal so viel Raub ändert das kaum, weil der Bot wenig im Lager hat.
- Bot-Playtest 14 Tage (0.6.26, noch mit Beute), drei Welten, sorgfältiger Bot (`--offen` = ohne Verteidigung): Mit Türmen hält er je nach Fraktion 93 bis 98 % der Angriffe. Investierte Legierung gegenüber 0.6.25: Aurora +9 %, Ferron +2 %, Vanta +3 %, Kael −1 %. Ohne Verteidigung kommt je nach Fraktion gut die Hälfte bis drei Viertel durch, investiert wird dann 2 bis 6 % weniger als mit (Ferron 2 % mehr).

## Regeln fürs Gelände

- Räumbar sind Fels und Wasser ohne Gebäude, in der Hauptbasis und in Außenposten. Kristalladern, Ruinen und die offene Karte bleiben.
- Je Kachel: Fels 30, Wasser 60 Legierung mal Kernstufe zu Hause; Grundzeit 5 und 10 min über `teamMs`; ein Auftrag belegt einen Bautrupp, draußen kommt der Anmarsch dazu. Abbrechen gibt alles zurück.
- Zugeschüttetes Wasser ist auch für die Wege Land (`dry.js`, `wetness`, zu Hause und im Außenposten).
- Laufende Aufträge stehen in `state.clearing`; Kacheln in Arbeit tragen `work`, geräumte `was` (nach Ferrons Ernte auch `dug`). Die Eigenart je Fraktion steht nur in `factions.js` (`terrain`), Zahlen in `balance.js` (`CLEAR_*`, `RESERVE_*`, `HIDE_*`, `PERCH_RANGE`).
- Jede geräumte Kachel merkt sich, was sie war (`was`), und lässt sich für denselben Preis zurückverwandeln.
- Reserve nur zu Hause: mindestens 8 Kacheln Fels oder Kristall und 2 Wasserkacheln für Pumpen.
- Aurora räumt ein Feld von 2 × 2 auf einmal (dazu 40 Energie je Kachel). Ferron schickt Drohnen auf bis zu 4 Kacheln nacheinander, ohne Trupp, halber Preis, mit Ertrag beim ersten Mal. Vanta versteckt 4 (ab Kern 6: 8) Kacheln Gebäude je Ort auf geräumtem Grund, die ein Durchbruch zuletzt trifft. Kael stellt Plasmatürme auf Fels, die eine Kachel weiter schießen.
### Wachen: wer wann kämpft (Stand 0.6.53)

- Kampfrechnung: `guns.js` (`strikes`, `CHARGE`, `CHARGE_REST`), Verteidiger in `homeguard.js` (`homeFighters`) und `raiders.js` (`defenders`). Figuren: `squadAt` in `effects/raids.js`, Streife in `effects/patrol.js`.
- Aurora: 4 Kacheln volle Stärke, danach 25 % bis zum Ende. Ferron: Drohnen ab Reichweite bis zum Ende. Vanta: ein Schlag aus dem Versteck, mit Absicht. Kael: die ganze Zeit.
- Wer beim Gegenschlag ist (30 min), verteidigt nicht (`isAway`). Das muss man sehen: Figuren laufen mit Schild zum Nest und kämpfen dort vor dem Maul (`render/effects/sortieFight.js`, Tiere des Nests sind dann mitten im Getümmel), Warnung, Übersicht und Rückblick sagen es (`guardsAway`, Feld `away` im Protokoll). Meldet jemand „Wachen stehen herum“, zuerst prüfen, ob ein Gegenschlag läuft.
- Niemand läuft durchs Wasser: Regel in `game/dry.js`. Kämpfende Wachen bleiben am Ufer (`dryReach`).
- Test-Knöpfe „Nest greift Basis an“ und „… auf Basis ansehen“ holen die Wachen vom Gegenschlag heim.
- Offen (vom Inhaber bestätigt, wird mit den Armeen gebaut): Verluste der Wachen je Fraktion. Die Zahlen oben sind unsere Wahl, nicht seine.

## Regeln je Fraktion

Alles steht in `src/game/factions.js`. Bis zur Fraktionswahl spielt man Aurora, der Test-Modus schaltet Aussehen und Regeln um. Zu Hause gelten sie für Türme, Wachen und Kombi-Gebäude, sonst für alle dieselben Regeln.

| | Aurora (Militär) | Ferron (Rohstoffe, Ausbreitung) | Vanta (Verstecken) | Kael (Einbunkern) |
| --- | --- | --- | --- | --- |
| Turm, Reichweite | Strahl, 6 | Drohnen, 8 | Hinterhalt, 4 | Granaten, 6 |
| Treffer (l = Stufe) | 2,5 × (3 + 2l) je Kachel, von halb auf anderthalbfach steigend | 1 + l je Kachel, noch 6 Kacheln nach | 20 + 5l aus dem Versteck, dann 8 am Ende des Stücks (ab 3 Kacheln) | 3 × (3 + 2l), sofort und jede 3. Kachel |
| Höchstzahl Türme | halb | anderthalbfach | wie bisher | anderthalbfach |
| Turmpreis | 250 Legierung, 35 Titan | 100, 10 | 150, 20 | 200, 30 |
| Verbrauch | 4 Energie je Turm und Stunde | 0,1 Energie je Straßenkachel und Stunde | keiner | keiner |
| Wachen | 4 Kacheln aus nächster Nähe mit doppelter Stärke, danach ein Viertel davon, bis der Angriff vorbei ist | Drohnen vom Leitstand, ganze Straße, ohne Wachstube | ein Schlag (15 + 10l), Streife doppelt so lang | Schilde, Türme in der Nähe nehmen keinen Schaden |
| Straße je Kachel (Boden, Fels, Wasser) | 5, 10, 20 | 3, 3, 3 | 4, 6, 16 | 7, 14, 28 |
| Bauzeit je Kachel | 1 s | 0,5 s, ohne Bautrupp | 1 s | 1,5 s |
| Überfälle | 5 schwächer | wie bisher | nur Nester bis 14 Kacheln, alle 8 statt 6 h (Hauptbasis 16 statt 12 h) | 10 schwächer |
| Unterbrechung | 20 min | 10 min | 30 min | 20 min |
| Dazu | Leute auf Straßen doppelt so schnell | Schäden heilen doppelt so schnell, eine Station mehr, Außenposten ein Viertel billiger | Stationen liefern 10 % weniger; Türme bleiben heil, solange die Abwehr hält | |
| Sonde | Lichtsonde: 2 s je Kachel, Sicht 6, springt einmal je Flug 12 Kacheln, wird 1 Kachel früher getroffen, steht 2 h, Start 50 | Spähdrohnen: zwei im Abstand 8, 3 s, Sicht 4, je 3 Treffer, Ersatz 3 min je Drohne, Start 40 | Schattenauge: 4 s, Sicht 5, 4 Treffer, nur aus halber Entfernung zu treffen, steht 24 h, Ersatz 20 min, Start 40 | Abwurfsonde: fällt 10 s auf gesehenes Land, Sicht 10, 12 Treffer, Patrouillen sehen sie nicht, steht 12 h, kommt nie zurück, Ersatz 20 min, 100 Energie ohne Kachelpreis |
| Arkologie | ein Viertel weniger Nahrung | Schichtbetrieb: Bauzeit 10 % kürzer | Zuzug doppelt so schnell | Miliz |
| Großschmelze | Stoßbetrieb: auf Tipp 2 h +35 %, alle 12 h | Nachglühen: sammelt 15 % der Laufzeit als Glut, bis 4 h Betrieb ohne Zutaten | Angezapfter Strom: halbe Energie | Serienbetrieb |
| Plasmakraftwerk | Überspannung: Während der Zündung kämpfen Türme und Wachen der Hauptbasis 50 % stärker, auch beim Gegenschlag | eine, zündet von selbst | eine, danach je 4 Energie Überschuss 1 Kristall | zwei Ladungen |

- Keine zwei Fraktionen teilen sich eine Kombi-Wirkung, ein Test prüft das. Bot-Playtest zu 0.6.44 (14 Tage, drei Welten, sorgfältiger Bot), investierte Legierung im Schnitt vorher/nachher: Aurora 85k/84k, Ferron 74k/74k, Vanta 86k/82k. Vanta zündet doppelt so oft und hungert seltener. Der Bot hebt die Zündung nicht für Angriffe auf.
- Kombi-Gebäude wirken nur, wenn sie wirklich gebaut und fertig sind (`effectOf` prüft `parts`). `scout` ist die alte Sonde aus früheren Spielständen.
- Gegenschlag: je Nest, das einen angreift, draußen oder an der Hauptbasis, und je Überfall einer. Er trifft den, der zuerst aufbricht. Greift das Nest nicht an, sagt sein Sheet das. Die Wachstube zieht `5 × 2 × (3 + 2l)` mal Versorgung von der Stärke ab, bei 0 fällt der Überfall aus. 15 min hin, 15 zurück, so lange verteidigt sie nicht. Warnung, Übersicht und Rückblick sagen dann, dass die Wachen fehlen. Danach ruht sie bis 12 h nach dem Aufbruch. Beute gibt es keine. Ist das Nest nach einem Aufbruch noch nicht wieder voll, zieht er bis zu 50 % mehr ab (`NEST_BARE`).
- Seit Spielstand Version 17 (`probes[].kind`, `hits` je Drohne, `side`, `leapt`, `sorties`).
- Neue Kacheln je 100 Energie (20 Welten): alte Sonde 165, Aurora 157, Ferron 159, Vanta 161, Kael etwa 157. Kombis bringen gegenüber keiner Wirkung 4,5 bis 7,3 % (7 Tage, sechs Lagen).
- Vantas Türme (0.6.33, Vorgabe des Inhabers: etwas stärker, aber nie so stark wie die anderen, dafür seltener überfallen). Ein Turm am besten Platz bei Kern 8, Stufe 1/3: Vanta 33/43, Ferron 43/63, Kael 48/52, Aurora 75/78. Mit allen erlaubten Türmen liegt Vanta ab Kern 8 auf jeder geprüften Stufe hinten. Bei Kern 5 schafft sie mit zwei Türmen mehr als Aurora mit ihrem einzigen, bei Kern 6 und Turmstufe 3 gleich viel. Bot-Playtest (14 Tage, vier Welten): rund ein Viertel weniger Überfälle, investierte Legierung unverändert (81k/82k im Schnitt).
- Bot-Playtest E2 (14 Tage, zwei Welten, sorgfältiger Bot), investierte Legierung im Schnitt vorher/nachher: Aurora 127k/117k, Ferron 89k/92k, Vanta 111k/106k, Kael 101k/100k. Aurora wehrt mit dem Gegenschlag mehr ab (abgewehrt/durchgekommen vorher 98/134, nachher 136/90). Vanta und Kael brauchen mehr Hydrokultur, weil ihre Arkologie nicht mehr spart: Der Bot, der darauf nicht achtet, hungert bei 14 bis 20 % der Besuche.
- Fehlt Energie für Türme oder Straßen, steht `towersDark` auf wahr und die Türme haben 25 % Kraft (`linesUse` in `supply.js`).
- Wer mehr Türme hat als erlaubt, behält sie und kann nur keine neuen bauen.
- Der Rückblick merkt sich Art und Fraktion (`kinds`, `fights`, `faction`), ein Wechsel im Test-Modus ändert alte Kämpfe nicht.
- Seit Spielstand Version 14 (`faction`, `towersDark`). Ältere Stände spielen als Aurora weiter und bekommen einmal einen Hinweis.
- Bot-Playtest 14 Tage, zwei Welten, sorgfältiger Bot (abgewehrt/durchgekommen): vorher 57/24 und 40/73, Aurora 69/12 und 53/66, Ferron 63/65 und 65/89 (fünf Stationen, mehr Außenposten), Vanta 58/22 und 20/64, Kael 79/2 und 77/40.

## Regeln für Schäden

- Zustand 0 bis 100 % je Straßenkachel, Station, Straßenturm und Gebäude (`state.wear`, nur was nicht heil ist). Ab 75 % heil, darunter angeschlagen (leistet 90 %), unter 50 % beschädigt (80 %), unter 25 % schwer beschädigt (60 %). Nie wird etwas zerstört.
- Ein Überfall, der durchkommt, nimmt dem Ziel 15 Punkte plus 35 mal den Anteil seiner Stärke, der übrig ist, mal Wucht der Welle (0,7 / 1 / 1,4). Rudel treffen bis zu 2, Horden bis zu 3 Bauwerke, die weiteren halb so stark und nur im Umkreis von 5 Kacheln, höchstens eines je zwei Streuner, die übrig sind (`outlook.hits`). Zum Außenposten laufen sie bis an ein Gebäude heran. Türme und Geschütze verlieren 15 (abgewehrt) oder 25 Punkte mal Wucht, aber nur, wenn die Streuner auf 3 Kacheln herankommen (Horde der Insekten 5). Leute verlieren nichts.
- Wird eine Straße oder Station schwer beschädigt getroffen, ist sie 20 min unterbrochen: Was dahinter liegt, liefert nicht.
- Leistung wirkt auf Ertrag und Nachschub (`lineOutput`: Stelle mal schlechteste Straßenkachel auf dem Weg) und auf die Stärke der Verteidiger (Versorgung mal Leistung, nie unter 25 %).
- Von selbst heilen 5 Punkte je Stunde, nur mit Verbindung zur Basis, Türme und Außenposten ab 50 % Versorgung. Ein Bautrupp braucht Anmarsch plus 1 min je 10 fehlende Punkte (höchstens 10 min), kostet nichts und macht das ganze Straßenstück oder den ganzen Außenposten heil.
- Unterversorgung macht nur dunkel (unter 75 % halb, unter 50 % ganz), keinen Schaden. In der Basis gehen die Lichter aus, wenn Energie, Wasser oder Kristall fehlt.
- Gebäude der Hauptbasis leisten beschädigt weniger, siehe "Regeln für die Verteidigung der Hauptbasis".
- Neue Bauwerke brauchen kein Schadensbild, nur einen Schlüssel in `structureAt` und den Filter beim Zeichnen.
- Seit Spielstand Version 12 (`wear`, `raidLog[].wear`). Ältere Stände kommen heil an. Version 15: `raidWaves`, `raidLog[].wave`, `size`, `wear.hits`.

## Regeln für Stationen und Straßen

- Station: 200 Legierung, 5 min plus Anmarsch (1 s je Kachel, 10 bis 90 s, davon 6 s zum Rand des Baufelds), belegt einen Bautrupp. Eine ab Kern 3, zwei ab Kern 5 (je Außenposten später eine mehr), höchstens ein Heliumsammler.
- Ausbau bis Stufe 5, höchstens halbe Kernstufe (aufgerundet). Grundkosten 80 Legierung. Ertrag je Stunde auf Stufe 1: Titan 3 (reich 6), Helium 4, mal `HIGH[Stufe]`. Verbrauch 8 Energie mal `LOW[Stufe]` aus dem Hauptlager, nach der Basis.
- Ohne Straße liefert sie nichts. Verbunden ist, was eine lückenlose Kette (nicht schräg) zur Hauptbasis hat, auch über eine andere Station.
- Straße: Kosten, Bauzeit und Nutzen je Fraktion verschieden, siehe "Regeln je Fraktion". Nur über gesehenes Land, nicht durch Baufelder, Ziele oder Fundstellen. Abbrechen gibt alles zurück, Abreißen und Aufgeben die Hälfte.
- Titan und Helium: Lager je 100 mal Kernstufe, direkt ins Lager. Der Kern kostet ab Stufe 5 auch 100, 200, 350, 550, 800 Titan (`upgradeCost` liefert je Rohstoff).
- Nachtbetrieb: Nach 8 h weg zählt jede weitere Stunde, solange Helium da ist (5 je Stunde), höchstens 4. Abschaltbar im Helium-Sheet. Fernsonde: 20 Helium, doppelte Reichweite je Befehl.
- Sicht: Station 5 Kacheln (Baustelle 1), Straße 2.
- Aufträge draußen stehen in `works` (`kind` offen: später Außenposten, Türme, Mauern).
- Spielstand Version 7 (`stations`, `works`, `roads`, `found`, `night`). Aus Version 6: ein laufender Kernausbau ab Stufe 5 wird ohne Titan fertig, ein eingereihter kommt mit seiner Legierung zurück.
- Kein Mangel an Titan im Playtest: Die Lager laufen voll, später die Preise für Außenposten und Waffen anpassen.

## Regeln für Straßenstufen

- Ausgebaut wird das ganze Stück bis zur nächsten Kreuzung, zuerst die Kacheln mit der niedrigsten Stufe. Stufe 2 ab Kern 5 für das Doppelte, Stufe 3 ab Kern 8 für das Vierfache des Preises einer neuen Kachel; 3 und 6 s je Kachel plus Anmarsch, ein Bautrupp. Die Zahlen sind Vorschläge.
- Stufe 2 und 3 verkürzen Unterbrechung (20, 15, 10 min), Heilen und Reparatur auf drei Viertel und die Hälfte. Der Transport ist auf jeder Stufe gleich.
- Abreißen gibt die Hälfte aller Stufen zurück, ein laufender Ausbau dort wird abgebrochen und voll erstattet.
- `state.paved` = Straßen ab Stufe 2 und ab Stufe 3 in derselben Form wie `state.roads`. Stufe nur über `roadLevel` abfragen. Test-Modus: "Alles: nächstes Aussehen" schaltet auch die Straßen weiter.

## Regeln draußen

- Sicht hat drei Stufen: in Sicht (live), gesehen (gedämpft, letzter Stand), unerforscht. Sicht geben das Baufeld (10 Kacheln) und jede Sonde (6). Allein `sight.js` entscheidet darüber.
- Ein Sektor heißt `segment:0..5`. Ob eine Kachel je gesehen wurde, steht in `known` (7.680 Bits je Segment als Base64).
- Sonden: eine, ab Kern 4 zwei, ab Kern 7 drei, ohne Bautrupp. Werte je Fraktion stehen unter "Regeln je Fraktion", hier die alte Sonde: 3 s je Kachel, Reichweite 60 Kacheln je Befehl, je Kernstufe über 1 dazu 15. Start 40 Energie plus 2 je Kachel; nicht geflogene Kacheln gibt es beim Umlenken, Anhalten und Zurückrufen zurück, ein neuer Weg in der Luft kostet keinen Start.
- Eine Sonde bleibt am Ziel stehen und kehrt 8 h nach dem letzten Befehl heim. Zurückrufen ist ein Heimflug, auf dem sie getroffen werden kann.
- 6 Kacheln unter Beschuss (im Stand je 3 s) bringen sie herunter. Treffer heilen erst zu Hause. Ersatz nach 10 min, die Absturzstelle bleibt 24 h markiert.
- Es schießen Stellungen und Bosse (5 Kacheln), KI-Basen (4 um das Baufeld) und Patrouillen (4). Nester nicht.
- Patrouille: 3 Kreaturen auf fester Runde Nest, Stellung, Stellung, 45 s je Kachel, allein aus der Uhrzeit. Um eigene Außenposten und Stationen läuft sie mit 2,5 Kacheln Abstand herum (`patrolSpot`). Die drei Tiere laufen sichtbar um die Mitte (`roam` in `movers.js`, nur Anzeige).
- Boss: zieht allein aus der Uhrzeit auf fester Runde durch seinen neutralen Sektor, 12 s je Kachel, 4 min Rast an fünf Stellen (Bau und vier Ecken). Die Runde meidet Wasser, Fundstellen (2 Kacheln) und Baufelder (8), um eigene Außenposten und Stationen geht er im Bogen von 4 Kacheln. Er speit von dort, wo er gerade ist, Gift, nur auf Sonden und nie im Schlaf.
- Seit 0.6.75 betritt der Boss nichts Eigenes: 2 Kacheln Abstand zu Straßen (samt Straßentürmen), 4 zu Stationen und Außenposten. Die Zeiten der Runde bleiben (sonst spränge er beim Bauen), nur das verbaute Stück wird durch einen Weg außen herum ersetzt; liegt dahinter alles abgeschnitten, bleibt er auf seiner Seite (`bossSpot` in `boss.js`). Seit 0.6.77 zählen auch Straßen und Außenposten im Bau, er plant also beim Auftrag um. Er beschädigt nichts; dass er Bauten angreift, ist vom Inhaber für die Boss-Belagerung (H3) gewünscht (2026-12-26, Karte). Patrouillen weichen weiter nur Stationen und Außenposten aus.
- Außer Sicht steht der Boss blass dort, wo man ihn zuletzt sah. Sonden merken die Uhrzeit in `seen` (Schlüssel der Fundstelle), Bauwerke rechnen eine Runde zurück; gespeichert wird sonst nichts.
- An einem vollen Nest wohnen 4 Kreaturen. In den letzten 2 min vor dem Aufbruch schlüpft das Rudel einzeln dazu (`packBeast`), dann laufen alle zusammen los, auch die Bewohner (`packOf`, `marching`): Tier k am Nest ist Tier k im Kampf, auch im Rückblick. Danach ist das Nest leer, alle 75 min schlüpft ein Bewohner (`resident`), nach 5 h ist es voll (`nestFill` in `src/game/nests.js`, aus `raids` und `raidWaves` gerechnet, ohne eigenen Spielstand).
- Aus einem Nest kommen höchstens zwei Überfälle, draußen und auf die Hauptbasis. Bricht einer auf, solange das Nest vom anderen noch nicht wieder voll ist, fehlen ihm bis zu 40 % Stärke und Tiere (`packShare`, `NEST_WEAK`). Später sollen auch Angriffe der Spieler davon haben. Am Nest schießen sie nicht. Jede Kreatur auf der Karte zeichnet `drawBeast` in `figures/beast.js`.
- Welche Art ein Nest brütet, folgt aus seinem Schlüssel (`broodOf`), auch für Patrouillen seines Sektors und Angriffe. Die Form von Tier n steht in `LINEUP`, nur eine Horde hat einen Anführer (n = 0) und vier besondere Gegner (n = 1 bis 4, `elite` in `WAVES`). Diese haben je Art eine Regel (`BROODS` in `nests.js`): Säure der Insekten reicht 5 Kacheln, Bestien treffen beim Durchbruch mit 1,25-facher Wucht. Alle anderen Formen sind reines Aussehen. Ein Bildpunkt ist so groß wie beim Nest.
- Weg, Startzeit und Welt legen das Ergebnis fest (kein Zufall). Sonden rechnen auch offline, unabhängig vom 8-Stunden-Deckel der Wirtschaft.
- Spielstand Version 6 (`known`, `seen`, `probes`, `probeReady`, `probeLosses`). Aus Version 5: erkundete Sektoren gelten als gesehen, eine laufende Sektorsonde wird erstattet. Aus 0.6.0 weiter wie bisher: Kosten der Außenposten voll zurück.

## Wirtschaftsregeln

- Alle Zahlen stehen in `balance.js` und `buildings.js`.
- Gerechnet wird in Schritten von 10 s: Kern und Reaktoren, dann Recycler und Bohrer, Hydrokultur, Schmelze. Fehlt Energie, laufen alle Verbraucher anteilig.
- Bezahlt wird nur aus dem Lager. Die Lagergrenze gilt für Lager plus Ausgang. Ein Gebäude mit vollem Lager steht und verbraucht nichts. Das gilt auch, wenn der Test-Modus mehr als die Grenze hineinlegt („+1000 je Ressource“): Dann kommt nichts dazu, bis wieder Platz ist.
- Der Kommandokern liefert immer etwas Nahrung, Wasser, Energie und Legierung, damit es keine Sackgasse gibt.
- Nahrung und Wasser verbrauchen die Leute (siehe oben).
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
- Wirkung je Fraktion verschieden, siehe "Regeln je Fraktion". Serienbetrieb: je volle Stunde ohne Stocken +5 % bis +10 % (`streakMs`). Zwei Ladungen: Zünden verbraucht eine.
- Kommt mit Z2b eine Besetzung dazu, sie beim Verschmelzen zusammenzählen und beim Trennen verteilen.
- Das Feld `parts` hält die Teile fest. Spielstand-Version bleibt 3.
- Namen über `buildingName(type, look)` und `stationName(kind, look)` (in der Oberfläche `look` aus `useLook()`, bei fremden Basen deren Fraktion; fehlt ein eigener Name, gilt der allgemeine), Ausbaukosten über `upgradeCost`, Ausbauende über `upgradeEnd`, Platzprüfung nur über `fits` (offen für die Fraktionen).
- Jeder neue Gebäudetyp braucht vier Formen: Aurora in `buildingArt.js`, die anderen in `src/render/factions/`, dazu Namen in `names.js`. Ein Test prüft alle Bilder je Stufe.

## Türme der Basis (0.6.66)

- Der Plasmaturm (Hauptbasis, 2 × 2) steht in `src/render/bigTowers.js`: 32 Pixel je Kachel, Sockel 64 × 80 (ragt `RISE` = 16 Pixel nach oben über seine Kacheln), Kopf 64 × 64. Der Geschützturm im Außenposten (2 × 2, seit 0.6.70) nutzt dieselben Zeichnungen und Angriffe.
- Außenposten: Ein großer Geschützturm hat Kraft, Kosten (120) und Energie (12) von zwei früheren, Höchstzahl halbiert und aufgerundet. Die Grenze, wie viel einer Welle ein Verteidiger höchstens schafft (`solo`), verdoppelt sich für ihn. Alte Stände (19 auf 20): Aus je zweien wird einer.
- Maße je Turm (`tiles`, `up`, `pivot`, Kopfbild) stehen in `SHAPES` in `aimedArt.js`. Bilder mit Überstand tragen `up`; wer ein Gebäudebild zeichnet, rechnet ihn mit (`spotOf` in `drawBase.js`, `drawBattle.js`, `BuildingIcon.jsx`).
- Gebäude werden von hinten nach vorn gezeichnet (nach unterer Kante), sonst liegt ein hinteres über dem Turm. Der Turm darf unten ein Stück des Gebäudes dahinter verdecken.
- Das Stufenschild kommt nach dem Turm (`drawLevel`), auch in der bewegten Ebene. Ohne Strom ist der Turm in der bewegten Ebene so dunkel wie sein Gebäudebild (`powerless`).
- Große Bilder bekommen weniger, gröbere Risse und Löcher (`coarse` in `decay.js`).
- Schüsse passen zur sichtbaren Waffe (Vorgabe aus dem Test zu 0.6.66): Kaels Doppelrohr feuert flache Leuchtspuren (`TURRET.kael` in `effects/attacks.js`, 0.6.67), in der Hauptbasis und am Geschützturm im Außenposten und seit 0.6.71 auch am Straßenturm (Rohre stehen fest, `tower` in `weapons/kael.js`).

### Waffenbilder (0.6.69)

Vorgabe aus dem Test zu 0.6.67: Alle Angriffe brauchen dasselbe Niveau wie die Türme, Auroras Strahl ist der Maßstab, und jeder Angriff muss sichtbar aus seinem Geschütz kommen.

- Ferron, Vanta und Kael stehen in `src/render/effects/weapons/` (`ferron.js`, `vanta.js`, `kael.js`), je mit `turret` (Plasmaturm und Geschützturm) und `tower` (Straßenturm). Aurora ist unverändert.
- Gezeichnet wird in feinen Pixeln (`u / 2`, 32 je Kachel), nicht in Klötzchen von `u`. Geschosse sind Sprites mit Kontur und Kantenlicht wie die Türme (`weapons/fine.js`: `makeSprite`, `stamp`), 24 Drehstufen.
- Ferron: Stachler (Drohnen aus Chrom und Panzerblech) und Wabeneinschläge. Vanta: Sicheln aus der Linse; am Lauerposten Blick, Bodenriss und zwei Krallen in der Form der Turmkrallen, die zuschnappen; Krallenhieb beim zweiten Schlag.
- Ferrons Türme haben kein Rohr (Rückmeldung: „warum sieht es aus wie ein Geschütz, wenn er Drohnen schießt“): Plasmaturm und Geschützturm tragen ein flaches Startdeck mit Wabenzellen (`DECK` in `bigTowers.js`), das sich nicht dreht; die Stachler heben aus den Zellen ab und landen dort wieder. Kael: Mündungsfeuer je Rohr, Hülsen, Leuchtspur, fliegende Granaten, Feuerball mit Krater.
- `cycle` und `impact` sind wie vorher, an der Rechnung ändert sich nichts. `shot.type` sagt, ob ein Plasmaturm oder Geschützturm schießt.
- Offen als nächster Schritt: Angriffe, Treffer und Explosionen der Gegner auf dasselbe Niveau.
- Alte Rückblicke: Ein Rechteck 1 × 1 passt zu keinem großen Turm (`turretOn`), dort wird nichts gezeichnet.
- Links und rechts bleibt die Gasse frei. Schäden und Versorgungsmangel kommen wie überall aus `decay.js`.
- Noch nicht gebaut (Stand T2; T1 hat der Inhaber am 2026-12-25 abgenommen, 6 von 6 Punkten): die geplanten Kombis mit Türmen (`GEBAEUDE-PLAN.md` 4b) und der Boss vor der Basis (H3) müssen auf 2 × 2 umgerechnet werden. Plan: `/mnt/project-files/docs/TUERME-PLAN.md`.
- Bots (14 Tage, Bauer, 3 Welten): investierte Legierung höchstens 4 % unter vorher. Ferron 3 und Vanta 5 Durchbrüche an der Hauptbasis statt 0. Ursache ist der Platz, nicht die Kraft: In der vollen Bot-Basis findet sich kein 2 × 2 nah genug am Weg, bei Vanta (4 Kacheln Reichweite) schoss gar kein Turm. Wer versetzt, kann das lösen; die Bots räumen dafür nicht um.

## Figurenregeln

- Jede Fraktion braucht einen eigenen Umriss, nicht nur eigene Farben (Rückmeldung 0.6.63): Aurora schlank mit rundem Helm, Ferron schwebende Drohne, Vanta Kapuze und Umhang, Kael gedrungen wie ein Zwerg (runder Helm, zwei Schultern, große Fäuste).
- Wachen im Kampf (`squadAt` in `effects/raids.js`): Die Stelle der Streife zählt nur so, wie sie beim ersten Schlag war, und sie kehren erst nach ihrem letzten Schlag um. Sonst rutschen sie vor und zurück.
- „Kampf vorführen“ (`figures/battle.js`, `draw.js`) nutzt `ATTACKS.guard` wie das Spiel, ohne Türme.

- Größe und Feinheit (Wunsch des Inhabers, 25.12.2026): Figuren und Monster haben gleich große feine Pixel, die Monster sind etwa doppelt so groß (`WIDTH` in `figures/beast.js`). Vor einer Änderung nebeneinander ansehen.

- Neue Figuren oder Posen kommen in `figures/figureArt.js` (Raster 28 × 28 feine Pixel, Füße bei Zeile 26, Blick nach rechts). Waffe, Schild und Werkzeug gehören zur Figur, nie als Aufsatz darüber. `tests/unit/figures.test.js` prüft, dass keine Pose an den Rand stößt.
- Wer eine Figur zeichnet, nimmt `paintFigure` (Füße bei x, y; Größe eines Grafik-Pixels). Wachen über `paintGuard`; ohne Wachstube sind es Bewohner.

- Figuren zeigen nur: Sie lesen den Spielstand und ändern ihn nie. Nichts wird gespeichert, `src/game/` importiert nichts aus `figures/`.
- Sie laufen auf den Kanten zwischen den Kacheln. Gebäude sind links und rechts 2 Grafik-Pixel schmaler.
- Der Bautrupp rennt (4 Grafik-Pixel je Schritt) zu einer neuen Baustelle, sonst wäre er bei 30 s Bauzeit erst gegen Ende dort.
- Sie sind nicht antippbar. Nicht gezeichnet wird unter 14 px Kachelgröße, außer Sicht, bei offenem Sheet und im Hintergrund. Nach 2 Minuten ohne Berührung halbe Rate, bei "Bewegung reduzieren" stehen sie still.
- Bis zur Fraktionswahl (Etappe 4) ist man Aurora.

## Regeln fürs Baumenü

- Reiter sind Versorgung, Industrie, Verteidigung, Armee (`group`), höchstens 9 Karten je Reiter. Leere Reiter sagen, was später kommt (`COMING`). Gibt es nur eine Gruppe (Fels, Wasser, Außenposten), entfallen die Reiter.
- Maus und Tastatur: Drüberfahren oder Fokus zeigt die Infos, Klick auf die Karte baut. Finger: Antippen zeigt die Infos, nur der Knopf baut.
- Das Sheet ändert beim Wechseln nie die Höhe, sonst rutschen die Karten unter der Maus weg. Alle Fassungen liegen dafür übereinander (`.stack`).
- Jedes neue baubare Gebäude braucht `what` und einen Reiter, jedes Rezept `how` (Test).

## Bauregeln

- Alle Gebäude einer Kachelfläche müssen auf erlaubtem Gelände stehen: der Kristallbohrer nur auf Fels oder Kristallader, alle anderen nur auf Boden. Wasser und Ruinen sind unbebaubar.
- Kein Gebäude kommt über die Stufe des Kommandokerns.
- Um den Kern bleibt eine Zone von 6 × 6 Kacheln immer freier Boden.
- Bauen und Ausbauen kostet Legierung. Versetzen ist kostenlos und braucht keinen Trupp; der Kommandokern und Baustellen bleiben stehen.

## Kartenregeln

- Jeder Punkt des Bodens hängt nur von seiner Stelle in der Welt ab, sonst sieht man Nähte zwischen den Blöcken. Rauschfelder müssen ein Segment (1920 Grafik-Pixel) glatt teilen. Eine neue Fraktion braucht einen Eintrag in `PLATES`. Je Bild werden höchstens rund 10 ms neue Blöcke gemalt, bis dahin steht dort das grobe Bild.
- Das Baufeld (12 × 16) liegt mittig im Heimatsektor; dort gilt das Gelände des Spielstands, außerhalb das des Rings. 
- Ein Segment hängt nur von Seed und eigener Nummer ab, damit der Ring wachsen kann.
- Im Höchst-Baufeld (20 × 28) liegen keine Ziele und nur die eigene Zufahrt.
- Ein Tipp aufs Baufeld unter 24 px Kachelgröße zoomt nur heran.
- Die Kameraposition wird nicht gespeichert.
- KI-Basen folgen allein aus Seed, Heimatplatz und Uhrzeit, nichts davon wird gespeichert. Ihre Stufen fangen nach einigen Stunden wieder bei 1 an.

## Regeln, die Tests erzwingen

- Version in `package.json`, `APP_VERSION` und oben im `CHANGELOG` ist gleich.
- Keine Spielregel außerhalb von `factions.js` fragt nach dem Namen einer Fraktion (`names.js` enthält nur Texte).
- `src/game/` enthält keinen Zufall, keine Uhrzeit, kein `Math.pow`/`**`, kein React und kein Firebase.
- Jeder Tab passt ohne Scrollen, Tippflächen sind mindestens 40 px groß, keine Fehler in der Konsole.

## Hosting

- Vercel-Projekt `frontline-helion` (Team `luca-boese-s-projects`), baut nur `main`.
- `main` und `develop` liegen auf GitHub. Standard-Branch auf GitHub ist noch der erste Arbeitsbranch; umstellen auf `main` kann nur der Inhaber (Settings, General).

## Offen

- Der Plan sieht ein privates Repo vor.
- Ruinen räumen (einmalige Beute) kommt mit dem Rückkehrbericht (Z3).

## Als Nächstes

0. Felsen räumen (0.6.54): Der Inhaber sieht das Bild `/mnt/project-files/gebaeude/felsen-raeumen-vier-fraktionen.png` und spielt die Punkte `clear-*` der Testliste. Plan: GEBAEUDE-PLAN.md Abschnitt 5a. Offen: Die Bots räumen nie, die Zahlen (Preise, Zeiten, Ferrons Ertrag) sind nicht mit Bots geprüft.

1. Der Inhaber spielt 0.6.31: Laufen und kämpfen die gewohnten Wachen, ist die Wahl der Straße klar, gehen Rückblicke rechtzeitig weg, ist der Raub fair? Aus 0.6.29: Versteht man, was ein Gebäude bringt und warum nichts dazukommt? Aus 0.6.27: Sind die Überfälle jetzt lang und stark genug, sieht man alle Verteidiger mit ihrer eigenen Art? Aus 0.6.26: Lohnt sich die Verteidigung der Hauptbasis, spürt man einen Durchbruch, verteidigt jede Fraktion wirklich anders? Aus 0.6.25: Sind die Wellen spürbar und fair, sieht man, wo der Schaden entsteht, versteht man den Rückblick? Sehen die Einfahrten aus jeder Richtung gut aus? Aus 0.6.22 und 0.6.23 noch offen: Versteht man, was Außenposten, Türme und Stationen brauchen und wann sie wieder voll versorgt sind? Fühlen sich Türme, Wachen und Straßen der vier Fraktionen wirklich verschieden an? Danach spielt er E2 (0.6.32): Fühlen sich die vier Sonden verschieden an, merkt man die Wirkung der Kombi-Gebäude, lohnt sich der Gegenschlag?
2. Noch offen aus 0.6.10 bis 0.6.21: Schließen die Straßen jetzt aus jeder Richtung natürlich an, erkennt man die Fraktionen auf dem Ring? Erkennt man die Gebäude der Fraktionen, passen die Namen? Lohnt sich der Ausbau der Straßen, sieht man die Stufen? Versteht man die Schadensstufen und die Blitze? Findet man sich im Baumenü zurecht? Sieht man, woher die Streuner kommen und was ein Turm bringt? Nerven die Überfälle?
3. Der Inhaber spielt H2: Wirkt die Karte lebendig, ist der Boss bedrohlich, sieht man, dass sich ein Rudel sammelt? Erst nach der Abnahme: Belagerung durch den Boss (H3, ohne Belohnung), K2e Mauern und Berge, dann K2f schwere Waffen.

Der Kartenplan (geht bei Widerspruch vor dem Projektplan) liegt in den Projektdateien: `/mnt/project-files/docs/KARTENPLAN.md`.

## Ideenliste

- Fertige Gebäude abreißen.
- Mit Mitspielern (ab Etappe 5): Sonden anderer Spieler finden Vantas Türme schwerer (Vorgabe des Inhabers, 24.12.2026).
- Weitere Verschmelz-Rezepte: Biosphäre (Z2), Bastion (Etappe 4), eins je Fraktion.

## Änderungsverlauf

- 0.6.77 (2026-12-26): Rückmeldung zu 0.6.76 (Gift passt; Boss soll bei neuen Wegen umplanen): Straßen und Außenposten zählen schon, während sie gebaut werden. Spielstand unverändert.
- 0.6.76 (2026-12-26): F1a Schwarmstart. Probekolonie Ferron im Test-Modus, Drohnen statt Leute, Drohnenstock, Anbauen am Bestand, mehrere Neubauten. Spielstand 21 (`trial`).
- 0.6.78 (2026-12-26): F1a nachgebessert: Zahl möglicher Neubauten und Anbau-Regel sichtbar, Brutkammer mit sichtbarem Schlüpfen.
- 0.6.75 (2026-12-26): Testergebnis zu 0.6.74 (7 von 8 passen; Gift sehr grob, Boss lief über Straßen und an der Titanmine vorbei): Gift neu gezeichnet, Boss geht um Straßen, Stationen und Außenposten herum. Spielstand unverändert.
- 0.6.74 (2026-12-26): Alle 14 Gegner außer Boss und Nestern neu in 32 Bildpunkten je Kachel gezeichnet (`figures/beastArt.js` mit `sculpt.js`, ohne Veredelung), nach Ja des Inhabers zu den Testbildern (`abnahme/gegner-fein/` in den Projektdateien). Nach links neu beleuchtet. Breite 1,5 statt 1,4 Kacheln. Regeln und Spielstand unverändert.
- 0.6.73 (2026-12-26): Test zu 0.6.71: Kaels Straßenturm gefiel nicht (zitterte, Rohre immer nach oben, Überfall nicht gezielt ansehbar). Per Karte „B: flacher Panzerturm“: Sockel und Kopf getrennt (`roadTowers.js`), Kopf schwenkt (`drawTurning` in `siteArt.js`), eine Kanone. Kein Rückstoß mehr auf ganze Straßentürme. Test-Modus „Straßenturm-Überfall“. Nur Anzeige, Spielstand unverändert.
- 0.6.72 (2026-12-26): Testergebnis zu 0.6.71 (Boss lief rückwärts, grüne Sabber-Linien wirkten billig, kleine Trupps starben alle auf einmal) eingearbeitet. Spielstand unverändert.
- 0.6.71 (2026-12-26): Straßentürme neu und größer (`roadTowers.js`, `towers.js` und `lurker` entfallen), Bild vom Inhaber per Karte gewählt (Kael Variante A: Doppelrohr, Kanonenfeuer statt Granaten). Eine Kachel, Werte und Spielstand unverändert. Werden jetzt nach den Mauern gezeichnet. Testschritt `go('roadTower')`.
- 0.6.70 (2026-12-25): Inhaber will auch in den Außenposten die großen Türme und keine kleinen mehr, per Karte „Ja, Straßentürme auch“. Geschützturm 2 × 2, Spielstand 20. Straßentürme folgen nach Bild.
- 0.6.69 (2026-12-25): Turmangriffe von Ferron, Vanta und Kael neu gezeichnet (Testergebnis zu 0.6.67: nur Auroras Geschütze passen zum Angriff). Spielstand unverändert.
- 0.6.68 (2026-12-25): D4, Teil 2: Boss, Boss-Bau und Nester neu gezeichnet, Inhaber bestätigt das Bild per Karte („Ja, so einbauen“). Boss 3,5 statt 3,4 Kacheln breit. Test `art.test.js` erlaubt jetzt halb durchsichtige Bodenfarben. Spielstand unverändert.
- 0.6.67 (2026-12-25): Testergebnis zu 0.6.66: 6 von 6 passen, Kaels Schüsse passen aber nicht zum Turm. Inhaber wählt per Karte „A: Kanonenfeuer“. Testliste aufgeräumt. Spielstand unverändert.
- 0.6.66 (2026-12-25): Testergebnis zu 0.6.65 („Türme zu klein“), Inhaber wählt per Karte „C: 2 × 2 und hoch“. Stand T1: Plasmaturm 2 × 2, dreifache Kraft, Kosten und Energie, ein Drittel so viele. Spielstand 19. Test-Modus: „Alte Türme laden“.
- 0.6.65 (2026-12-25): Rückmeldung zu 0.6.64 (Türme fallen gegen Figuren, Gegner und Gebäude ab): Plasma- und Geschützturm neu in 32 × 32, Entwurf vom Inhaber per Karte bestätigt.
- 0.6.64 (2026-12-25): Rückmeldung zu 0.6.63 (2 von 5 passten): Kael neu (gedrungen wie ein Zwerg), Wachen im Kampf ohne Vor und Zurück, Vorführung mit den echten Angriffen statt gleicher Linien. Spielstand unverändert.
- 0.6.63 (2026-12-25): D4, Teil 1: alle Figuren neu (Bewohner, Bauleute, Wachen je Fraktion), mit Dämmerung. Das Lichtgewehr der Aurora-Wache hält die Figur selbst. Monster veredelt und etwas größer (1,4 statt 1,3 Kacheln, feine Pixel so groß wie bei den Figuren). Spielstand unverändert. Offen für Teil 2: Gegner, Boss, Nester; Teil 3: Sonden, Züge, Effekte.
- 0.6.59 (2026-12-25): Wunsch des Inhabers in `CLAUDE.md` festgehalten: Alles Neue oder Geänderte passt samt Figuren, Rauch, Schäden und Versorgungsmangel zum Fraktionsstil. Geprüft an Wachstube, Lager, Schmelze und Großschmelze aller vier Fraktionen (Stufen, Schäden, Mangel, Wachfiguren): nichts zu ändern.
- 0.6.58 (2026-12-25): Rückmeldung zu 0.6.57 (1 passt, 2 nicht): Horde ging im Graben noch an einer Stelle durchs Wasser, Aurora-Wachstube sah nach Holzhütte aus. Beides behoben, Spielstand bleibt 18.
- 0.6.57 (2026-12-25): Rückmeldung zu 0.6.56 (1 passt, 1 nicht): Horde lief noch durchs Wasser (Graben ohne offenen Weg), Ruckeln auf dem Pixel 10 Pro XL, Gebäude wirkten wie aufgesetzt. Alles behoben, Spielstand bleibt 18.
- 0.6.56 (2026-12-25): Rückmeldung zu 0.6.55 (1 passt, 2 nicht): Ladeanzeige bei Ferron versetzt und bei Aurora wie ein Strich, Horde sprang beim Angreifen über den Wassergraben. Beides behoben, Graben eine Kachel weiter. Nur Anzeige, Spielstand bleibt 18.
- 0.6.55 (2026-12-25): Rückmeldung zu 0.6.54 (10 passen, 3 nicht): Reaktor-Effekte je Fraktion neu, Wachen kämpfen beim Gegenschlag wirklich, Test-Knöpfe „Wassergraben“ (Wasser war beim Test nicht zu sehen) und „Wache ist am Nest“. Die Testliste hat nur noch diese drei Punkte. Nur Anzeige, Spielstand bleibt 18.
- 0.6.54 (2026-12-25): Felsen räumen und Wasser zuschütten, in Hauptbasis und Außenposten, je Fraktion eigen. Spielstand 18 (`clearing`).
- 0.6.53 (2026-12-25): Rückmeldung zu 0.6.48: Die „herumstehenden Wachen“ waren beim Gegenschlag (`guardsAway` in `raiders.js`, Feld `away` im Protokoll). Sie laufen 1 Kachel je Sekunde zum Nest, mit Schild, und fehlen erkennbar in Warnung, Übersicht und Rückblick. Spielstand bleibt 17.
- 0.6.52 (2026-12-25): Wasser ist für alle, die nicht fliegen, gesperrt (eigene Straßen sind Brücken), Nester liegen trocken, Horden laufen breit verteilt, jedes Tier hat eigene Lebenspunkte und fällt einzeln. Spielstand unverändert, alte Rückblicke laufen wie bisher.
- 0.6.51 (2026-12-25): Effekte an Gebäuden (`render/effects/buildingEffects.js`): Betrieb, Kühlung, Warteschlange, jede Kombi-Wirkung je Fraktion, Zünden mit Welle. Neue Wirkungen bekommen immer ein Bild. Felsen neben Bauten klein, kein Wasser auf dem Bauplatz, Pumpe auf Pfählen. Leute zeigen das Zuzugstempo. Nur Anzeige, Spielstand unverändert. Test-Modus: „Alle Effekte ansehen“, „Ohne Gebäude-Effekte“.
- 0.6.50 (2026-12-25): Anführer beider Arten neu gezeichnet (goldene Königin, weißer Alpha, Ring darunter), Treffer- und Sterbebilder für alle Tiere. Nur Anzeige, Spielstand unverändert.
- 0.6.49 (2026-12-25): Aufwertung Schritt 2 (D2): neue Straßentürme und Angriffe für Aurora, Ferron und Kael, alle Bauten veredelt (`fine.js`), Fundamente, Schatten, Mauern und Tore, Baustellen je Fraktion, Aurora-Straßen dunkler mit Laternen. Nur Anzeige, Spielstand unverändert. Testliste: Punkte bis 0.6.47 sind gemeldet und gelöscht, die sieben beanstandeten kommen mit den Korrekturen neu.
- 0.6.48 (2026-12-25): Gemeinsame Prüfung von 0.6.43 bis 0.6.47, Testliste aufgeräumt. Bots (14 Tage, 2 Welten, Aurora, sorgfältig) gegen 0.6.42: Hauptbasis 34 abgewehrt und 2 durch wie vorher, draußen 142/80 statt 123/99, Fortschritt gleich. Spielstand bleibt 17.
- 0.6.47 (2026-12-25): Auroras Wachen kämpfen nach vier vollen Kacheln mit einem Viertel weiter statt heimzugehen (`CHARGE_REST`). Bots (14 Tage, 2 Welten): gleiche Abwehr, gleicher Fortschritt. Spielstand bleibt 17.
- 0.6.46 (2026-12-25): Wellen mit 6, 16 und 30 Tieren, besondere Gegner mit eigener Regel je Art, alle Tiere ziehen mit und das Nest ist danach geschwächt. Bots (7 Tage, 2 Welten): Abwehrquote und Fortschritt gleich. Spielstand bleibt 17.
- 0.6.45 (2026-12-25): Rückmeldung zu 0.6.42, damit ist der Boden (D1) abgenommen: Unter Gebäuden (`placeFloor`), Straßen, Türmen und Stationen (`setBuilt`) stehen keine Felsen und Kristalle mehr, Sträucher und Moos graublau. Spielstand unverändert.
- 0.6.44 (2026-12-25): Rückmeldung zu 0.6.40: doppelte Kombi-Wirkungen ersetzt (`shifts`, `tapped`, `surge` in `factions.js`). Spielstand unverändert.
- 0.6.43 (2026-12-25): Eigenes Nest für Insekten und Bestien, Bilder der besonderen Gegner. Spielstand bleibt.
- 0.6.42 (2026-12-25): Rückmeldung zum Boden: Das Bild eines Baufelds reicht zwei Kacheln über seine Grenze (`placeFloor`, `RIM`), die Grenzlinie liegt unter Kristallen und Felsen; neue Ruinen, Sträucher statt Gras, weniger Pflanzen. Spielstand unverändert.
- 0.6.41 (2026-12-25): Neuer Boden (Schritt D1 der aufgewerteten Grafik, danach Bauten und Türme, Licht, Figuren und Gegner). Spielstand unverändert.
- 0.6.40 (2026-12-25): Gemeinsame Prüfung von 0.6.35 bis 0.6.39, Testleiste klein im Rückblick, Schritte der Testliste nachgebessert. Spielstand unverändert.
- 0.6.39 (2026-12-25): Streife mit Knöpfen in eigenem Sheet statt Auswahlliste des Browsers, Waffen auf Streife gesenkt, Aurora und Ferron schießen gerade Schüsse. Spielstand bleibt 17.
- 0.6.38 (2026-12-24): Gegner neu gezeichnet: zwei Arten mit je fünf Formen in der Bildqualität von Nest und Boss, Rudel laufen mit mehr Abstand. Spielstand bleibt.
- 0.6.37 (2026-12-25): Rückmeldung zu 0.6.34. Vantas Straßenturm (`sites.js`, `lurker`) klappt zum Schlag auf, neue Bilder für beide Schläge (`attacks.js`, `over` liegt über den Streunern), Zahlen weg. Gegenschlag gegen den Angriff auf die Hauptbasis. Kombi-Texte einheitlich (`Ability` in `TileSheet.jsx`). Spielstand bleibt 17.
- 0.6.36 (2026-12-24): Boss und Patrouillen speien Gift statt Laser, schlafende Bosse schießen nicht, das Rudel schlüpft einzeln und zieht selbst los, alle Kreaturen gleich groß über `drawBeast`. Spielstand bleibt.
- 0.6.35 (2026-12-25): Testleiste behält keine alten Schritte mehr (doppelte React-Schlüssel), Sprung zum richtigen Nest für den Gegenschlag. Spielstand bleibt 17.
- 0.6.34 (2026-12-24): Testliste im Test-Modus mit Leiste beim Spielen, Notizen und Ergebnis zum Kopieren. Spielstand bleibt 17.
- 0.6.33 (2026-12-24): Vantas Türme schlagen zweimal (20 + 5 je Stufe, dann 8 am Ende des Stücks) statt einmal (15 + 10 je Stufe). Große Zahl je Schlag. Nester kommen bei Vanta alle 8 und 16 h. Spielstand bleibt 17.
- 0.6.32 (2026-12-24): E2, eigene Sonden und Wirkung der Kombi-Gebäude je Fraktion, Gegenschlag für Aurora. Spielstand 17.
- 0.6.31 (2026-12-24): Keine Beute, Raub beim Durchbruch der Hauptbasis, dieselben Wachen auf Streife und im Kampf, Straße der Streife wählbar, angesehene Rückblicke verschwinden. Spielstand bleibt 16.
- 0.6.30 (2026-12-24): Stand H2: wandernder Boss mit Bau, Trampelpfad und letzter Sichtung, Kreaturen um die Nester. Bots (7 Tage, 3 Welten): Fortschritt gleich, Sondenverluste etwas höher.
- 0.6.29 (2026-12-24): Gebäude zeigen, was wirklich ankommt und warum, Ausgang oben sichtbar, Bericht nach einer Pause, Test-Knöpfe überfüllen das Lager nicht mehr. Spielstand bleibt 16.
- 0.6.28 (2026-12-24): Unterbrochene Straßen je Fraktion eigen, statt Krater mit Flamme. Nur Darstellung.
- 0.6.27 (2026-12-24): Patrouillen lebendig und mit Abstand zu eigenen Bauten, große Wellen nur gemeinsam zu halten, Rückblick länger, neuester zuerst, mit Beute. Spielstand bleibt 16.
- 0.6.26 (2026-12-24): H1, Hauptbasis verteidigen: Plasmaturm, Wachstube, Angriffe aus dem Nest, Beute, je Fraktion verschieden. Spielstand 16.
- 0.6.25 (2026-12-24): Spähtrupp, Rudel und Horde, wachsende Stärke, Schaden am Angriffsort, drehende Geschütze, beschrifteter Rückblick. Spielstand 15.
- 0.6.24 (2026-12-24): Straßen schließen aus jeder Richtung an Stationen an, eigene Einfahrten je Fraktion. Nur Darstellung.
- 0.6.23 (2026-12-24): Versorgung draußen verständlich: Bedarf, Ankunft, Zeit bis voll, Übersicht im Lager.
- 0.6.22 (2026-12-24): E1, eigene Regeln je Fraktion für Türme, Wachen und Straßen, im Test-Modus für alle vier spielbar. Spielstand 14.
- 0.6.21 (2026-12-24): Rückblick mit Regler, Tempo und sauberem Ende, eigene Angriffsbilder je Fraktion, Wachen laufen Streife.
- 0.6.20 (2026-12-24): Plätze und Tore an den Straßenenden, Züge je Fraktion und Straßenstufe, Wappen auf Ring und Karte, Leute von Kael in Oliv.
- 0.6.19 (2026-12-23): Eigene Formen und Namen aller Gebäude, Stationen und Türme für Ferron, Vanta und Kael, je Ausbaustufe.
- 0.6.18 (2026-12-23): Straßen in drei Stufen ausbauen, eigenes Aussehen je Stufe, kürzere Unterbrechung. Spielstand 13.
- 0.6.17 (2026-12-23): Schäden in vier Stufen mit Heilen und Reparatur, Unterversorgung sichtbar.
- 0.6.16 (2026-12-23): Versorgung über Außenposten weiterleiten, Transporter laden um, Versorgungsweg auf der Karte.
- 0.6.15 (2026-12-23): Aussehen von Gebäuden, Türmen und Stationen je Ausbaustufe, echte Gebäudebilder weit herausgezoomt.
- 0.6.14 (2026-12-23): Aussehen der Straßen, Transporter und Türme je Fraktion, Schäden an Türmen und Straße sichtbar, Wachen kämpfen selbst.
- 0.6.13 (2026-12-23): Rückblick und Warnung bei Überfällen, eigene Stufen für Straßentürme.
- 0.6.12 (2026-12-23): K2d, Überfälle, Straßentürme, Streife, Schäden und Reparatur auf Karte und Ring.
- 0.6.11 (2026-12-23): Neues Baumenü mit Reitern, Infofeld und Kombi-Hinweis; Absturz beim Aufbruch nach draußen behoben.
- 0.6.10 (2026-12-23): Z2a, die Leute der Basis bauen selbst, Wohnplätze, Zuzug, Essen und Trinken.
- 0.6.9 (2026-12-23): K2c, Außenposten gründen, bauen und versorgen.
- 0.6.8 (2026-12-23): Straßenziehen vereinfacht, Bautrupps laufen aus der Basis hinaus und zurück.
- 0.6.7 (2026-12-23): K2b, Fundstellen, Stationen, selbst gezogene Straßen, Transporter, Nachtbetrieb, Fernsonde.
- 0.6.6 (2026-12-23): K2a2 Teil 2: drei Nebelstufen (in Sicht, gesehen, unerforscht), auch im Ring-Tab.
- 0.6.5 (2026-12-23): K2a2 Teil 1: Sonden fliegen selbst gesteckte Wege und können abgeschossen werden, Patrouillen der Kreaturen.
- 0.6.4 (2026-12-23): Pixelbilder für die Ziele auf der Karte.
- 0.6.3 (2026-12-23): Nebel als dunkler Schleier im Pixelstil.
- 0.6.2 (2026-12-23): Nebel des Krieges statt schwarzer Kästen.
- 0.6.1 (2026-12-23): K2a, dunkle Karte und Sonden; Außenposten, Sperren, Straßen und Transporte aus 0.6.0 entfernt.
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
- 0.6.60 (2026-12-25): D3: Dämmerung, Licht je Fraktion, Power-Modus beim Zünden, Schalter „Licht“. Nur Anzeige. Testliste: Punkte zu 0.6.55 bis 0.6.58 vom Inhaber getestet und gelöscht, fünf neue zum Licht.
- 0.6.61 (2026-12-25): Testergebnis zu 0.6.60: vier von fünf Punkten passen, „Energie leer“ zeigte nichts. Jetzt Stromausfall mit Blitz und Schleier. Tempo auf dem Pixel passt (238 bis 240 Bilder/s mit und ohne Licht).
- 0.6.62 (2026-12-25): Testergebnis zu 0.6.61: Licht passt, die Lampen an den Mauern saßen versetzt und wie aufgeklebt. Jetzt im Pfosten selbst, Schleier beim Stromausfall entfernt, Regel „nie wie aufgeklebt“ in `CLAUDE.md`.
