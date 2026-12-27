// APP_VERSION muss immer der Version in package.json entsprechen (ein Test prüft das).
export const APP_VERSION = '0.6.78';

// Neueste Version zuerst.
export const CHANGELOG = [
  {
    version: '0.6.78',
    date: '2026-12-26',
    changes: [
      'Probekolonie Ferron: Knopf, Baumenü und Schwarm sagen, wie viele Neubauten gleichzeitig gehen',
      'Die Regel zu den orangen Feldern steht im Baumenü und beim Platzieren',
      'Der Drohnenstock hat eine Brutkammer: Darin wächst der Kokon, und man sieht jede neue Drohne schlüpfen',
    ],
  },
  {
    version: '0.6.77',
    date: '2026-12-26',
    changes: ['Der Boss plant schon um, sobald du eine neue Straße oder einen Außenposten in Auftrag gibst, nicht erst, wenn er fertig ist'],
  },
  {
    version: '0.6.76',
    date: '2026-12-26',
    changes: [
      'Test-Modus: Probekolonie Ferron, der Schwarmstart. Drohnen statt Leute, kein Essen und Trinken, mehrere Neubauten gleichzeitig, angebaut wird am Bestand',
      'Deine eigene Basis bleibt dabei, wie sie ist',
    ],
  },
  {
    version: '0.6.75',
    date: '2026-12-26',
    changes: [
      'Der Giftangriff ist neu gezeichnet: ein zäher Batzen mit Tropfen, Spritzern und einer Lache, so fein wie der Boss',
      'Der Boss läuft nicht mehr über deine Straßen: Er geht außen herum, an Stationen und Außenposten mit Abstand vorbei, und kehrt um, wo es keinen Weg gibt',
    ],
  },
  {
    version: '0.6.74',
    date: '2026-12-26',
    changes: [
      'Alle Gegner außer Boss und Nestern sind neu gezeichnet, so fein wie diese: Insekten, Bestien, Anführer und besondere Gegner',
      'Nach links gedreht werden sie neu beleuchtet, das Licht kommt immer von links oben',
    ],
  },
  {
    version: '0.6.73',
    date: '2026-12-26',
    changes: [
      'Kaels Straßenturm ist jetzt ein flacher Panzerturm, dessen Kanone zum Gegner schwenkt',
      'Straßentürme zittern beim Schießen nicht mehr',
      'Test-Modus: Knopf „Straßenturm-Überfall“ zeigt gezielt einen Angriff, bei dem der Straßenturm schießt',
    ],
  },
  {
    version: '0.6.72',
    date: '2026-12-26',
    changes: [
      'Der Boss dreht sich in die Richtung, in die er läuft: zu dir, weg, nach links und rechts',
      'Statt grüner Striche: Gifttropfen an den Insekten, und am Nest nagen die Tiere an Knochen',
      'Auch kleine Trupps fallen im Überfall einzeln nacheinander',
    ],
  },
  {
    version: '0.6.71',
    date: '2026-12-26',
    changes: [
      'Die Straßentürme aller Fraktionen sind neu und größer gezeichnet, wie kleine Brüder der großen Türme (eine Kachel, gleiche Werte)',
      'Kaels Wachbunker hat ein Doppelrohr und feuert Leuchtspuren statt Granaten',
      'Straßentürme stehen vor den Mauern der Außenposten und verschwinden nicht mehr dahinter',
    ],
  },
  {
    version: '0.6.70',
    date: '2026-12-25',
    changes: [
      'Auch in den Außenposten stehen jetzt große Geschütztürme (2 × 2), mit denselben Zeichnungen wie in der Hauptbasis',
      'Ein großer Turm ist doppelt so stark, teuer und stromhungrig wie bisher ein kleiner, dafür gibt es halb so viele',
      'Alte Spielstände: Aus je zwei Geschütztürmen wird ein großer, laufende Aufträge werden erstattet',
    ],
  },
  {
    version: '0.6.69',
    date: '2026-12-25',
    changes: [
      'Die Turmangriffe von Ferron, Vanta und Kael sind neu gezeichnet, so fein wie die Türme selbst',
      'Ferron schickt Stachler mit Flügeln und Düse, Treffer schlagen Waben; sein Turm ist jetzt ein Startdeck mit Wabenzellen statt eines Geschützes',
      'Vantas Geschütz wirft Schattensicheln aus der Linse, unter dem Ziel des Lauerpostens brechen Krallen wie seine eigenen hervor und schnappen zu',
      'Kaels Rohre haben Mündungsfeuer, Hülsen und Pulverdampf, seine Granaten sieht man fliegen und einschlagen',
    ],
  },
  {
    version: '0.6.68',
    date: '2026-12-25',
    changes: [
      'Der Boss, sein Bau und die Nester beider Arten sind neu gezeichnet, so fein wie Figuren und Türme',
      'Leere Nester zeigen zerbrochene Eier und erloschene Glut',
    ],
  },
  {
    version: '0.6.67',
    date: '2026-12-25',
    changes: [
      'Kaels Turm in der Hauptbasis und sein Geschützturm im Außenposten feuern aus dem Doppelrohr flache Leuchtspuren statt Granaten im Bogen',
    ],
  },
  {
    version: '0.6.66',
    date: '2026-12-25',
    changes: [
      'Der Plasmaturm der Hauptbasis ist jetzt 2 × 2 Kacheln groß und ragt nach oben, neu gezeichnet für alle vier Fraktionen',
      'Ein großer Turm schießt dreimal so stark, kostet dreimal so viel und braucht dreimal so viel Energie, dafür gibt es ein Drittel so viele',
      'Alte Spielstände: Aus je drei Türmen wird ein großer, laufende Aufträge werden erstattet',
      'Test-Modus: „Alte Türme laden“ zeigt die Übernahme',
    ],
  },
  {
    version: '0.6.65',
    date: '2026-12-25',
    changes: ['Plasmaturm und Geschützturm neu gezeichnet, so fein wie die Figuren, bei allen vier Fraktionen und auf jeder Ausbaustufe'],
  },
  {
    version: '0.6.64',
    date: '2026-12-25',
    changes: [
      'Kael hat eine eigene Form: gedrungen wie ein Zwerg, mit rundem Helm, breiten Schultern und großen Fäusten',
      'Wachen rutschen im Kampf nicht mehr vor und zurück',
      '„Kampf vorführen“ zeigt die echten Angriffe jeder Fraktion, ohne Türme, die Kreaturen kämpfen aus der Nähe',
    ],
  },
  {
    version: '0.6.63',
    date: '2026-12-25',
    changes: [
      'Alle Figuren neu gezeichnet, feiner und je Fraktion eigen: Bewohner, Bauleute mit eigenem Werkzeug und Wachen mit eigener Waffe',
      'Die Figuren dämmern mit der Basis, Visiere und Augen leuchten weiter',
      'Die Monster haben jetzt dieselbe Feinheit wie die Figuren und sind etwas größer, etwa doppelt so groß wie eine Figur',
    ],
  },
  {
    version: '0.6.62',
    date: '2026-12-25',
    changes: [
      'Die Laternen auf den Mauerecken sind keine eigenen Aufsätze mehr: Es leuchtet das Licht im Pfosten selbst, bei allen vier Fraktionen',
      'Gebäude ohne Strom ohne eckigen Schleier, sie werden in ihrem eigenen Bild dunkel',
    ],
  },
  {
    version: '0.6.61',
    date: '2026-12-25',
    changes: [
      'Licht deutlich kräftiger: tiefere Dämmerung, größere Lichtkreise mit farbigem Schein (Variante „Abend“)',
      'Gebäude ohne Strom liegen im Dunkeln und tragen einen großen blinkenden Blitz, die Laternen der Basis glimmen dann rot',
      'Test-Modus: „Stromausfall“ statt „Energie leer“, hält an, bis man ihn wieder ausschaltet',
    ],
  },
  {
    version: '0.6.60',
    date: '2026-12-25',
    changes: [
      'Dämmerung auf der Karte: Fenster, Laternen auf den Mauerecken, Straßen, Kristalle, Leuchtpflanzen und Nester leuchten, jede Fraktion in eigener Farbe und Form',
      'Gebäude ohne Energie oder Versorgung bleiben dunkel, beschädigte leuchten schwächer',
      'Beim Zünden fährt die ganze Basis sichtbar hoch und pulsiert, solange die Zündung läuft, je Fraktion anders',
      'Schalter „Licht“ im Tab Mehr und „Ohne Licht“ im Test-Modus',
    ],
  },
  {
    version: '0.6.59',
    date: '2026-12-25',
    changes: ['Nur Dokumentation: Regel für stimmige Grafik bei allem Neuen (im Spiel ändert sich nichts)'],
  },
  {
    version: '0.6.58',
    date: '2026-12-25',
    changes: [
      'Die Horde geht nirgends mehr durchs Wasser: Kommt sie von einer Seite nicht trocken an ein Gebäude, greift sie das nächste erreichbare an oder kommt von einer anderen Seite',
      'Beim Nagen und Abziehen springt kein Tier mehr über Wasser',
      'Test-Modus: Der Wassergraben hat immer eine offene Lücke',
      'Aurora: Wachstube, Lager und Schmelze aus hellem Stahl statt Holz und Ziegel',
      'Die allgemeine Notiz der Testliste beginnt mit jeder Version leer',
    ],
  },
  {
    version: '0.6.57',
    date: '2026-12-25',
    changes: [
      'Angriff der Horde ruckelt nicht mehr: Wasser und Wege werden beim Zeichnen nicht mehr ständig neu berechnet',
      'Liegt Wasser quer vor der Basis, geht die Horde außen herum zur freien Seite statt hindurch',
      'Gebäude stehen direkt auf dem Boden, ohne eigene Platte darunter',
    ],
  },
  {
    version: '0.6.56',
    date: '2026-12-25',
    changes: [
      'Die Ladeanzeige im Kraftwerk sitzt auch bei Ferron im Gebäude und zeigt einzelne Zellen in der Farbe der Fraktion',
      'Die Horde springt beim Angreifen nicht mehr über Wasser: Sie läuft um den Graben herum bis an ihr Ziel',
    ],
  },
  {
    version: '0.6.55',
    date: '2026-12-25',
    changes: [
      'Der Reaktor wirkt bei jeder Fraktion anders, im Betrieb, beim Laden und beim Verstärken: keine gleichen Striche in anderer Farbe mehr',
      'Beim Gegenschlag kämpfen die Wachen wirklich: Tiere stürmen aus dem Nest, fallen getroffen um, die Wachen weichen aus und wehren Bisse ab',
      'Test-Modus: „Wassergraben“ und „Wache ist am Nest“',
    ],
  },
  {
    version: '0.6.54',
    date: '2026-12-25',
    changes: [
      'Felsen räumen und Wasser zuschütten, in der Basis und in Außenposten. Für Bohrer und Pumpen bleibt immer genug, und alles lässt sich zurückverwandeln',
      'Jede Fraktion macht es anders: Auroras Lichtschnitt (2 × 2), Ferrons Drohnen mit Ertrag, Vantas Versteck auf geräumtem Grund, Kaels Türme auf Fels mit mehr Reichweite',
      'Test-Modus: „Räumen sofort fertig“ und „Gelände zurücksetzen“',
    ],
  },
  {
    version: '0.6.53',
    date: '2026-12-25',
    changes: [
      'Wachen beim Gegenschlag laufen sichtbar zum Nest und tragen ein Schild, wann sie zurück sind, statt auf der Stelle zu treten',
      'Fehlen Wachen deshalb bei der Abwehr, sagen es jetzt die Warnung, die Übersicht „Überfälle und Abwehr“ und der Rückblick',
      'Die Test-Knöpfe für Angriffe auf die Hauptbasis holen die Wachen vorher heim',
    ],
  },
  {
    version: '0.6.52',
    date: '2026-12-25',
    changes: [
      'Wer nicht fliegt, geht um Wasser herum: Gegner, Wachen, Bautrupps und Reparaturteams. Über eine eigene Straße darf man auch auf dem Wasser. Um die Nester ist es trocken',
      'Horden laufen breit verteilt statt auf einer Spur',
      'Jedes Tier hat eigene Lebenspunkte und fällt einzeln. Türme und Wachen zielen auf bestimmte Tiere, je Fraktion anders, große Tiere haben einen eigenen Lebensbalken',
    ],
  },
  {
    version: '0.6.51',
    date: '2026-12-25',
    changes: [
      'Gebäude zeigen jetzt, was sie tun: Rauch, Funken und Licht im Betrieb, Kühlung, Warteschlange und die eigene Wirkung jedes Kombi-Gebäudes',
      'Das Zünden hat eine Animation: Blitz und Druckwelle vom Kraftwerk, dann läuft die Kraft sichtbar zu den Anlagen, je Fraktion anders',
      'Felsen, Kristalle und Wasser neben Bauten bleiben auf ihrer Kachel, die Wasserpumpe steht auf Pfählen',
      'Die Leute zeigen, wie oft jemand einzieht',
      'Neu im Test-Modus: „Alle Effekte ansehen“ und „Ohne Gebäude-Effekte“',
    ],
  },
  {
    version: '0.6.50',
    date: '2026-12-25',
    changes: [
      'Die Anführer der Horden sind neu gezeichnet: bei den Insekten eine goldene Königin, bei den Bestien ein weißer Alpha, beide doppelt so groß wie ein normales Tier und mit leuchtendem Ring',
    ],
  },
  {
    version: '0.6.49',
    date: '2026-12-25',
    changes: [
      'Neue Straßentürme für Aurora, Ferron und Kael: Im Kampf öffnen sie sich, jede Ausbaustufe sieht anders aus',
      'Neue Angriffe: Auroras Lichtlanze mit Lichtsäulen, Ferrons Drohnenschwarm, Kaels Granatensalve',
      'Alle Gebäude, Stationen und Einfahrten sind feiner gezeichnet, mit Licht, Schatten und eigenem Fundament',
      'Basis und Außenposten haben eine Mauer mit Toren, bei jeder Fraktion anders',
      'Baustellen je Fraktion: Lichtprojektoren, Schweißdrohnen, dunkler Nebel oder ein Kran',
      'Auroras Straßen sind dunkler, mit Laternen am Rand',
    ],
  },
  {
    version: '0.6.48',
    date: '2026-12-25',
    changes: ['Testliste aufgeräumt: Drin sind nur noch die zehn neuen Punkte'],
  },
  {
    version: '0.6.47',
    date: '2026-12-25',
    changes: [
      'Auroras Wachen kämpfen jetzt bis zum Ende mit: vier Kacheln mit voller Stärke, danach mit einem Viertel weiter. Vorher gingen sie nach fünf Kacheln heim und standen herum, während die Horde weiterlief',
      'Leitstand draußen: Auf kleinen Handys passt auch der Knopf zum Ausbauen ganz ins Fenster, wenn der Außenposten weiterleitet',
    ],
  },
  {
    version: '0.6.46',
    date: '2026-12-25',
    changes: [
      'Angriffe fühlen sich nach Horde an: 6, 16 oder 30 Tiere statt 4, 8 oder 14, und sie stürmen gemeinsam los',
      'In jeder Horde laufen vier besondere Gegner mit. Die Säure von Skorpion und Brutmutter reicht 5 statt 3 Kacheln weit, Behemoth und Hydra treffen beim Durchbruch ein Viertel härter',
      'Beim Angriff ziehen alle Tiere mit. Danach ist das Nest leer und füllt sich in 5 Stunden wieder. So lange ist der nächste Angriff aus diesem Nest schwächer, und der Gegenschlag trifft bis zur Hälfte härter',
      'Test-Modus: „Horde sammelt sich“ und „Nest gerade leer“',
    ],
  },
  {
    version: '0.6.45',
    date: '2026-12-25',
    changes: [
      'Wo gebaut ist, stehen keine Kristalle und Felsen mehr: Bohrer, Straßen, Türme und Stationen sehen sauber aus',
      'Sträucher und Moos sind graublau statt grün und passen zum Boden',
    ],
  },
  {
    version: '0.6.44',
    date: '2026-12-25',
    changes: [
      'Jedes Kombi-Gebäude wirkt jetzt bei jeder Fraktion anders, keine Wirkung gibt es doppelt',
      'Ferrons Arkologie: Schichtbetrieb, alles baut 10 % schneller. Sie spart keine Nahrung mehr',
      'Vantas Großschmelze: Angezapfter Strom, sie braucht nur halb so viel Energie. Der Serienbetrieb bleibt bei Kael',
      'Auroras Plasmakraftwerk: Überspannung, während der Zündung kämpft deine Basis um die Hälfte stärker. Die zweite Ladung bleibt bei Kael',
    ],
  },
  {
    version: '0.6.43',
    date: '2026-12-25',
    changes: [
      'Jede Art hat ihr eigenes Nest: Insekten brüten in Türmen mit glühenden Waben, Bestien in einem Hügel mit Hörnern und Rippen. Nester sind größer als bisher',
    ],
  },
  {
    version: '0.6.42',
    date: '2026-12-25',
    changes: [
      'Die Grenze von Basis und Außenposten schneidet nichts mehr ab: Kristalle, Felsen und Seen gehen darüber hinweg',
      'Ruinen sind als Mauerreste mit Fenster und Torbogen zu erkennen, statt der Grasbüschel wachsen runde Sträucher',
    ],
  },
  {
    version: '0.6.41',
    date: '2026-12-25',
    changes: [
      'Neuer Boden, der erste Schritt der aufgewerteten Grafik: Erde und Staub statt Schachbrett, Seen mit Ufer, richtige Felsen, Berge, Kristalle und Ruinen',
      'Basis und Außenposten stehen auf Bodenplatten, jede Fraktion auf ihren eigenen. Die kleinen Punkte zeigen die Kacheln',
      'Auch weit herausgezoomt und auf dem Ring',
      'Test-Modus: „Alter Boden“ zum Vergleichen',
    ],
  },
  {
    version: '0.6.40',
    date: '2026-12-25',
    changes: [
      'Testliste: Während ein Rückblick läuft, macht sich die Leiste klein, damit man den Kampf sieht',
      'Testliste: „Zum Nest“ springt zuerst zu dem Nest, das deine Hauptbasis angreift, und zur Wachstube führt jetzt immer ein Weg',
    ],
  },
  {
    version: '0.6.39',
    date: '2026-12-25',
    changes: [
      'Wohin die Wachen gehen, wählst du jetzt mit großen Knöpfen: Wachstube antippen, dann auf „Streife“. Die alte Auswahlliste flimmerte und klappte zu',
      'Bei Ferron geht dasselbe im Schwarmknoten, dort starten seine Drohnen',
      'Wachen tragen ihre Waffe auf Streife gesenkt und richten sie erst im Kampf auf den Gegner. Aurora schießt mit einem Lichtgewehr, Ferrons Drohnen feuern kurze rote Schüsse',
    ],
  },
  {
    version: '0.6.38',
    date: '2026-12-24',
    changes: [
      'Neue Gegner, so fein gezeichnet wie Nest und Boss: Manche Nester brüten Insekten (Hetzer, Stecher, Speier, Panzerkäfer), andere Bestien (Reißer, Schwinge, Giftkröte, Rammbock). Genau diese greifen dich dann auch an',
      'Jede Horde hat einen eigenen, größeren Anführer',
      'Kreaturen schauen in ihre Laufrichtung, beißen sichtbar zu und laufen im Angriff mit mehr Abstand',
      'Test-Modus: „Zum Insekten-Nest“ und „Zum Bestien-Nest“',
    ],
  },
  {
    version: '0.6.37',
    date: '2026-12-25',
    changes: [
      'Vantas Straßenturm sieht neu aus: eine schwarze Knospe über einem Riss im Boden, die zum Angriff aufklappt und ein goldenes Auge zeigt. Mit jeder Ausbaustufe wachsen mehr Dornen',
      'Sein erster Schlag: Ein Riss läuft zu den Streunern, dann bricht ein Kranz aus großen Dornen heraus. Beim zweiten Schlag reißen Krallen von hinten. Die Zahlen darüber sind weg, die Stärke bleibt gleich',
      'Gegenschlag mit Aurora geht jetzt auch gegen den Angriff auf die Hauptbasis. Greift ein Nest dich nicht an, steht dort der Grund',
      'Kombi-Gebäude sagen klarer, was sie bei deiner Fraktion Besonderes können: ein Name, ein Satz und der Stand jetzt, überall gleich aufgebaut',
      'Test-Modus: „Gegenschlag bereit“ stellt alles hin, was man dafür braucht',
    ],
  },
  {
    version: '0.6.36',
    date: '2026-12-24',
    changes: [
      'Bosse und Patrouillen speien Gift auf Sonden statt mit Lasern zu schießen. Solange ein Boss schläft, lässt er Sonden in Ruhe',
      'Vor einem Überfall kriechen die Tiere einzeln aus dem Nest. Genau diese laufen dann los und greifen an, in derselben Größe. Die vier Bewohner am Nest bewegen sich mehr',
      'Test-Modus: „Boss wecken“ und „Sonde zum Boss“',
    ],
  },
  {
    version: '0.6.35',
    date: '2026-12-25',
    changes: [
      'Testliste: Nach „Passt nicht“ mit Notiz blieben die Knöpfe alter Punkte stehen, ließen das Leuchten flackern und verdeckten das Spiel. Jetzt steht immer nur der aktuelle Punkt da',
      'Testliste: „Zum Nest“ springt zu einem Nest, bei dem der Gegenschlag auch geht, nicht zu dem, das nur die Hauptbasis angreift',
      'Testliste: Gemeldete Punkte sind herausgenommen',
    ],
  },
  {
    version: '0.6.34',
    date: '2026-12-24',
    changes: [
      'Test-Modus: Die Testliste steht jetzt im Spiel. Der Knopf „Testliste“ zeigt alle offenen Punkte zum Abhaken, mit Platz für Notizen',
      'Auf Wunsch steht der aktuelle Punkt in einer Leiste über den Tabs, während du spielst, und auch oben im Test-Modus',
      'Die Schritte eines Punkts lassen sich direkt in der Leiste auslösen. Der nächste Knopf leuchtet, danach auch der, den du im Spiel brauchst. Was deinen Spielstand umbaut, fragt vorher nach',
      '„Ergebnis kopieren“ macht daraus einen Text zum Einfügen im Chat',
      'Behoben: Der Knopf „Großschmelze aufladen“ im Test-Modus ließ das Spiel abstürzen',
    ],
  },
  {
    version: '0.6.33',
    date: '2026-12-24',
    changes: [
      'Schläge aus dem Versteck sind nicht mehr zu übersehen: Bei Vantas Türmen, Geschützen und Wachen steht jetzt drei Sekunden lang groß da, wie viel Kraft der Schlag gekostet hat, live und im Rückblick',
      'Vantas Türme schlagen jetzt zweimal zu: erst aus dem Versteck, dann noch einmal schwach von hinten. Auf den Stufen 1 und 2 sind sie damit stärker als bisher, auf den hohen Stufen etwas schwächer, damit sie nie die Türme der anderen erreichen',
      'Dafür überfallen Nester Vanta seltener: draußen alle 8 statt 6 Stunden, die Hauptbasis alle 16 statt 12',
    ],
  },
  {
    version: '0.6.32',
    date: '2026-12-24',
    changes: [
      'Jede Fraktion erkundet jetzt anders: Aurora mit einer schnellen Lichtsonde, die einmal je Flug 12 Kacheln springt. Ferron mit zwei Spähdrohnen nebeneinander. Vanta mit dem langsamen, fast unsichtbaren Schattenauge. Kael wirft eine Sonde auf gesehenes Land, die sich eingräbt und 10 Kacheln weit sieht',
      'Kombi-Gebäude wirken je Fraktion anders. Großschmelze: Stoßbetrieb auf Tipp bei Aurora, Nachglühen bei Ferron, Serienbetrieb bei Vanta und Kael. Plasmakraftwerk: zwei Ladungen bei Aurora und Kael, Selbstzünder bei Ferron, Kristall aus Überschuss bei Vanta',
      'Die Arkologie spart Nahrung nur noch bei Aurora und Ferron. Bei Vanta ziehen neue Leute doppelt so schnell zu, bei Kael stellt sie die Miliz',
      'Aurora kann zurückschlagen: Tippe auf ein Nest, das dich überfallen will, und schicke deine Wache zum Gegenschlag. Der nächste Überfall wird schwächer oder fällt aus, dafür fehlt sie 30 Minuten zu Hause',
      'Test-Modus: „Großschmelze aufladen“ und „Gegenschlag bereit“',
    ],
  },
  {
    version: '0.6.31',
    date: '2026-12-24',
    changes: [
      'Verteidigen bringt keine Beute mehr, man kann nur verlieren: Kommt ein Angriff in der Hauptbasis durch, rauben die Streuner Legierung, höchstens ein Viertel deines Lagers',
      'Es kämpfen dieselben Wachen, die sonst Streife gehen: Sie laufen von dort los und kehren danach zurück. Kaels Wachen tragen einen richtigen Schild statt eines Blocks',
      'Wachen tragen ihre Waffe jetzt immer bei sich, auch in der Hauptbasis gehen sie sichtbar um ihre Wachstube',
      'Hat ein Außenposten mehrere Straßen, wählst du in der Wachstube, welche die Wachen ablaufen, bei Ferron im Leitstand',
      'Ein angesehener Rückblick verschwindet und schließt sich am Ende von selbst. Nicht angesehene bleiben höchstens einen Tag',
    ],
  },
  {
    version: '0.6.30',
    date: '2026-12-24',
    changes: [
      'Die Bosse stehen nicht mehr fest: Jeder zieht auf seinem Trampelpfad durch seinen Sektor und legt sich an fünf Stellen kurz schlafen. Um deine Außenposten und Stationen geht er herum',
      'Sonden schießt der Boss dort ab, wo er gerade ist. Außer Sicht steht er blass da, wo du ihn zuletzt gesehen hast, auch im Ring',
      'Um jedes Nest leben jetzt immer Kreaturen, die laufen, fressen und schlafen. Kurz vor einem Überfall sammelt sich das Rudel am Nest',
      'Wo der Boss früher stand, ist jetzt sein Bau',
    ],
  },
  {
    version: '0.6.29',
    date: '2026-12-24',
    changes: [
      'Jedes Gebäude zeigt, was wirklich ankommt, wenn es weniger oder mehr ist als sonst: bei vollem Lager, Mangel, Schäden oder Zündung. Dazu steht der Grund, bei vollem Lager mit Zahlen',
      'Kristall und Legierung im Ausgang stehen jetzt oben als kleine Zahl unter dem Lagerstand, bis du einsammelst',
      'Nach einer Pause sagt ein Hinweis auf der Karte, was dazukam. Antippen zeigt je Rohstoff, warum es nicht mehr wurde',
      'Test-Modus: „Überfall zum Ansehen“ und „Versorgungskette“ lassen keine Tausende Legierung mehr im Lager zurück. Damit standen danach alle Schmelzen still. Neu ist „Lager halb voll“',
    ],
  },
  {
    version: '0.6.28',
    date: '2026-12-24',
    changes: [
      'Eine unterbrochene Straße sieht jetzt bei jeder Fraktion anders aus: gesprungene Lichtplatten mit Funken bei Aurora, eine abgestürzte Boje bei Ferron, ein verschütteter Pfad mit violetten Schwaden bei Vanta, aufgerissene Panzerplatten mit Qualm bei Kael',
    ],
  },
  {
    version: '0.6.27',
    date: '2026-12-24',
    changes: [
      'Kreaturen stehen nicht mehr reglos auf der Karte oder in deinem Außenposten: Patrouillen laufen sichtbar umher und machen einen Bogen um alles, was du draußen gebaut hast',
      'Rudel und Horden hält draußen kein Turm mehr allein auf. Erst Türme, Geschütze und Wachen zusammen schaffen sie',
      'Der Rückblick zeigt kurze Kämpfe langsamer: Du siehst alle Verteidiger, auch die Wachen kommen zum Kämpfen',
      'Der Rückblick beginnt mit dem neuesten Überfall. Vorher kam der älteste zuerst, nach einem Wechsel der Fraktion noch mit dem Lichtstrahl von Aurora',
      'Die Beute steht jetzt auch im Rückblick',
      'Streuner laufen live mehr als doppelt so schnell',
    ],
  },
  {
    version: '0.6.26',
    date: '2026-12-24',
    changes: [
      'Die Hauptbasis kann sich verteidigen: Plasmatürme und eine Wachstube im Baumenü unter Verteidigung, ab Kern 4. Das Menü zeigt, was ein Turm an dieser Stelle gegen den nächsten Angriff bringt',
      'Ab Kern 5 greift alle 12 Stunden ein Nest deine Hauptbasis an, als Spähtrupp, Rudel oder Horde. Vorschau, Warnung und Rückblick gibt es wie draußen',
      'Ein Durchbruch beschädigt je nach Welle bis zu 2, 5 oder 8 Gebäude dort, wo die Streuner ankommen. Beschädigte Gebäude leisten weniger, bis sie repariert sind. Zerstört wird nichts, der Kern bleibt heil',
      'Abgewehrte Angriffe auf die Hauptbasis bringen Legierung, große Wellen mehr',
      'Jede Fraktion verteidigt anders: Aurora wenige Lichtstrahlen und eine Elitewache, Ferron viele Drohnentürme und Drohnen am Kern, Vanta Hinterhalte und eine schwer zu findende Basis, Kael viele Geschütze, Schildträger und eine Miliz aus der Arkologie',
      'Türme zu Hause drehen sich zum Ziel und haben je Fraktion vier Ausbaustufen. Ohne Energie treffen sie schwächer',
    ],
  },
  {
    version: '0.6.25',
    date: '2026-12-24',
    changes: [
      'Überfälle kommen jetzt als Spähtrupp, Rudel oder Horde: 4, 8 oder 14 Streuner, verschieden stark. Je mehr du draußen gebaut hast, desto stärker werden sie. Die Übersicht sagt dir vorher, was kommt',
      'Ein Durchbruch tut richtig weh: Rudel und Horde beschädigen mehrere Bauwerke, der Außenposten verliert mehr Versorgung',
      'Schaden entsteht nur noch dort, wo die Streuner ankommen und zubeißen. Türme leiden nur, wenn sie dicht an ihnen vorbeilaufen',
      'Geschütze im Außenposten drehen sich zum Ziel, bei jeder Fraktion mit eigenem Aufbau. Ohne Feind suchen sie langsam die Umgebung ab',
      'Rückblick mit Beschriftung: Welle und Kraft über den Streunern, Klammern um das Ziel, Namen an der Abwehr, die gerade schießt, Schaden in Prozent und ein Satz, was gerade passiert',
    ],
  },
  {
    version: '0.6.24',
    date: '2026-12-24',
    changes: [
      'Straßen schließen jetzt aus jeder Richtung sauber an Titanminen und Helium-Stationen an: Jede Fraktion hat dafür eigene Einfahrten, von vorn, von der Seite und von hinten',
      'Transporter fahren sichtbar unter das Dach der Einfahrt, statt vor der Wand zu verschwinden',
    ],
  },
  {
    version: '0.6.23',
    date: '2026-12-24',
    changes: [
      'Versorgung auf einen Blick: Leitstand, Station und Straßenturm zeigen, was sie brauchen, ob es ankommt und in welcher Zeit sie wieder voll versorgt sind',
      'Neu im Lager: „Versorgung draußen“ listet alles auf, das Dringendste zuerst. Antippen springt hin',
      'Fehlt draußen etwas, leuchtet das Lager auf der Karte. Am Außenposten steht, zu wie viel Prozent er versorgt ist',
    ],
  },
  {
    version: '0.6.22',
    date: '2026-12-24',
    changes: [
      'Türme, Wachen und Straßen spielen sich jetzt bei jeder Fraktion anders. Im Test-Modus schaltest du unter "Fraktion: Aussehen und Regeln draußen" zwischen allen vier um',
      'Du spielst Aurora: Türme sind zweieinhalbmal so stark, teurer und brauchen je 4 Energie pro Stunde. Neu bauen darfst du nur noch halb so viele, deine vorhandenen Türme bleiben alle stehen',
      'Auroras Wachen rennen den Streunern entgegen, auf deinen Straßen sind deine Leute doppelt so schnell, und jeder abgewehrte Überfall bringt Legierung und Titan',
      'Kael bunkert sich ein: viele Türme mit schweren Granaten, Schildträger davor und die sicherste, teuerste Straße',
      'Ferron breitet sich aus: billige Straßen ohne Bautrupp, eine Station mehr, billigere Außenposten und Drohnen, die Streunern nachjagen',
      'Vanta versteckt sich: Weniger Nester finden die Straße, Türme schlagen einmal hart aus dem Hinterhalt zu',
      'Beim Setzen eines Turms siehst du, an welchen Stellen des Wegs er trifft',
    ],
  },
  {
    version: '0.6.21',
    date: '2026-12-24',
    changes: [
      'Rückblick vorspulen: Zieh den Regler an jede Stelle des Überfalls oder tippe auf 1×, dann läuft er doppelt oder viermal so schnell',
      'Der Rückblick beginnt kurz vor dem ersten Schuss und hat ein richtiges Ende. Gefallene Streuner lösen sich auf, Überlebende ziehen nach dem Durchbruch ab, nichts bleibt stehen',
      'Jede Fraktion greift anders an: Aurora mit einem Strahl, der immer dicker wird, Ferron mit Drohnen, Vanta mit Dornen aus dem Boden, Kael mit schweren Granaten. Das gilt für Straßentürme und Geschütze, auch die Wachen kämpfen je Fraktion anders. Die Stärke ist noch überall gleich',
      'Wachen gehen im Außenposten ihre Runde und laufen als Straßenwache die Straße auf und ab',
    ],
  },
  {
    version: '0.6.20',
    date: '2026-12-24',
    changes: [
      'Straßen enden nicht mehr stumpf: Stationen stehen auf einem Platz aus demselben Belag, in Basis und Außenposten führt ein Tor hinein',
      'Neue Transporter: kleiner als die Straße, fahren sichtbar in ihre Richtung und werden mit jeder Straßenstufe zu längeren Zügen. Aurora schickt Schwebeschlitten, Ferron Drohnen, Vanta Träger, Kael Kettenlaster',
      'Die Leute von Kael tragen jetzt das Oliv ihrer Gebäude und Straßen',
      'Jede Fraktion hat ein Wappen. Auf der Ringkarte und weit herausgezoomt siehst du damit, wem eine Basis gehört, die eigene ist weiß umrandet',
    ],
  },
  {
    version: '0.6.19',
    date: '2026-12-23',
    changes: [
      'Ferron, Vanta und Kael haben eigene Gebäude: jedes Haus, jede Industrie, jedes Kombi-Gebäude, jede Station und jeder Turm mit eigener Form in jeder Ausbaustufe. Zu sehen in den Basen der anderen auf der Karte',
      'Die Gebäude heißen auch anders: Bei Vanta wohnt man im Schlupfwinkel, bei Kael im Wohncontainer, bei Ferron im Drohnenstock',
      'Du spielst weiter Aurora. Die anderen drei schaltest du im Test-Modus unter "Aussehen der Fraktion" um',
    ],
  },
  {
    version: '0.6.18',
    date: '2026-12-23',
    changes: [
      'Straßen ausbauen: Tippe eine Straße an und baue das ganze Stück bis zur nächsten Kreuzung auf Stufe 2 (ab Kern 5) und Stufe 3 (ab Kern 8) aus',
      'Jede Stufe sieht anders aus, auch weit herausgezoomt: erst ein zweites Lichtband, dann goldene Kanten',
      'Ausgebaute Straßen heilen schneller. Ein schwerer Treffer unterbricht sie nur noch 15 oder 10 statt 20 Minuten',
    ],
  },
  {
    version: '0.6.17',
    date: '2026-12-23',
    changes: [
      'Schäden in vier Stufen: Straßen, Stationen, Straßentürme und Gebäude im Außenposten gehen langsam kaputt und sehen auch so aus, von Kratzern bis zu Rauch und Flammen. Beschädigtes leistet noch 90, 80 oder 60 %, ganz zerstört wird nie etwas',
      'Je besser deine Abwehr, desto weniger Schaden kommt durch. Türme, die mitkämpfen, bekommen auch etwas ab. Unterbrochen ist eine Straße oder Station erst, wenn sie schwer beschädigt ist',
      'Schäden heilen langsam von selbst, solange die Stelle versorgt ist. Ein Bautrupp macht sie in Minuten ganz heil, kostenlos',
      'Schlechte Versorgung sieht man: Die Lichter gehen aus, die Farben werden grau und an Türmen und Außenposten steht ein Blitz, gelb unter 75 %, rot unter 50 %',
    ],
  },
  {
    version: '0.6.16',
    date: '2026-12-23',
    changes: [
      'Versorgung weiterleiten: Tippe im Außenposten den Leitstand an und wähle "Von hier weiterleiten". So ziehst du die Straße zum nächsten Außenposten oder zu einer Station weiter',
      'Transporter fahren von Ort zu Ort und laden am Außenposten um, zu sehen an den Kisten: Nachschub grün hinaus, Titan und Helium zurück',
      'Ist die Kette vorn unterbrochen, bekommt alles dahinter nichts mehr. Der Knopf "Versorgungsweg" zeigt dir die ganze Strecke auf der Karte',
      'Mehrere Außenposten haben jetzt Nummern',
    ],
  },
  {
    version: '0.6.15',
    date: '2026-12-23',
    changes: [
      'Gebäude wachsen sichtbar: Ab Stufe 4, 7 und 10 bekommt jedes Gebäude der Basis ein neues Aussehen, auch der Kommandokern und die Kombi-Gebäude',
      'Draußen genauso: Geschützturm, Wachstube, Leitstand, Lichtpfeiler, Titanmine und Heliumsammler ändern sich ab Stufe 3 und 5',
      'Weit herausgezoomt siehst du jetzt echte kleine Gebäude statt einfarbiger Kästchen',
    ],
  },
  {
    version: '0.6.14',
    date: '2026-12-23',
    changes: [
      'Neue Straßen und Türme: Deine Kolonie baut weiße Lichtstraßen mit leuchtender Ader, Glasstege über Wasser, Lichtpfeiler als Straßentürme und eigene Transporter. Ist die Straße unterbrochen, erlischt sie dahinter',
      'Rückblick: Die Karte geht nah heran und läuft mit. Zu Beginn ist alles heil, dann siehst du Treffer an den Türmen und wie die Straße bricht',
      'Kampfspuren: Türme zeigen nach einem Überfall bis zu 20 Minuten Risse und Ruß, schießen aber mit voller Stärke weiter',
      'Wachen laufen den Streunern jetzt selbst entgegen und schießen. Die Wachstube feuert keinen Strahl mehr',
    ],
  },
  {
    version: '0.6.13',
    date: '2026-12-23',
    changes: [
      'Rückblick: Überfälle, die du verpasst hast, spielst du auf der Karte noch einmal ab, mit Weg, Schüssen und Ausgang. Die letzten sechs bleiben unter dem Knopf mit dem Schild',
      'Warnung: 30 Minuten vor jedem Überfall steht auf der Karte, wann er kommt und ob deine Abwehr reicht. Am PC geht unter "Mehr" auch eine Meldung im Browser',
      'Straßentürme haben jetzt eine eigene Stufe und hängen nicht mehr am Leitstand. Tippe einen Turm an, um ihn auszubauen, höchstens bis zur halben Kernstufe. Deine Türme behalten die Stufe, die sie hatten',
    ],
  },
  {
    version: '0.6.12',
    date: '2026-12-23',
    changes: [
      'Überfälle: Ab Kern 5 ziehen Streuner alle 6 Stunden aus den Nestern zu deinen Straßen, Stationen und Außenposten. Kommen sie durch, ist die Stelle 20 Minuten unterbrochen, zerstört wird nie etwas. Die ersten 24 Stunden ist Ruhe',
      'Der Knopf mit dem Schild zeigt jeden Überfall mit Stärke und Abwehr. Kennst du das Nest, siehst du auch, wann sie kommen',
      'Straßentürme: Stelle sie neben Straßen und Stationen auf. Beim Setzen siehst du sofort, wie viel sie bringen',
      'Die Wachstube kann ihre Wachen auf Streife schicken, sie laufen dann die Straße ab',
      'Schäden sind auf der Karte und im Ring zu sehen, zwei Leute flicken sie. Mit "Trupp schicken" geht es schneller',
    ],
  },
  {
    version: '0.6.11',
    date: '2026-12-23',
    changes: [
      'Neues Baumenü mit vier Reitern: Versorgung, Industrie, Verteidigung und Armee. In den letzten beiden kommen die Gebäude für die Basis später',
      'Vor dem Bau siehst du, was ein Gebäude macht, was es erzeugt und verbraucht und wie lange der Bau dauert: am PC beim Drüberfahren, am Handy beim Antippen. Dort baut erst der Knopf',
      'Ein gelbes Zeichen zeigt, was sich verschmelzen lässt, und das Menü sagt, wie viele Teile an der Stelle schon richtig stehen',
      'Behoben: Das Spiel konnte abstürzen, wenn Leute gerade zu einer Baustelle draußen aufbrachen',
    ],
  },
  {
    version: '0.6.10',
    date: '2026-12-23',
    changes: [
      'Gebaut wird jetzt nur noch von den Leuten deiner Basis: Sie laufen zur Baustelle, gehen für Stationen, Straßen und Außenposten hinaus und fehlen so lange zu Hause',
      'Wohntürme bringen Wohnplätze, alle 10 Minuten zieht jemand ein. Mehr Leute bauen schneller, essen und trinken aber auch mehr',
      'Neuer Knopf "Leute" neben dem Lager. Fehlt Nahrung oder Wasser, zieht niemand zu und Bauen dauert länger. Es geht aber niemand weg',
      'Im Außenposten stehen Wachen',
    ],
  },
  {
    version: '0.6.9',
    date: '2026-12-23',
    changes: [
      'Außenposten: Ab Kern 5 gründest du in einem neutralen Sektor eine kleine Verteidigungsanlage mit Leitstand, Geschütztürmen und Wachstube. Tippe dafür auf freies, schon gesehenes Land',
      'Der Außenposten braucht eine Straße zur Basis, sonst sinkt seine Versorgung. Er erlaubt eine weitere Station',
      '"Meine Basis" springt der Reihe nach durch Basis und Außenposten. Überfälle kommen in einer späteren Version',
    ],
  },
  {
    version: '0.6.8',
    date: '2026-12-23',
    changes: [
      'Straße ziehen: Die Karte zeigt gleich den ganzen Vorschlag. Die Straße lässt sich mit Finger oder Maus wegziehen, ein angetippter Punkt verschwindet wieder',
      'Bautrupps laufen sichtbar aus der Basis hinaus und später wieder herein, statt draußen neu aufzutauchen',
    ],
  },
  {
    version: '0.6.7',
    date: '2026-12-23',
    changes: [
      'Draußen gibt es Titan an den Bergen und Helium-3 im offenen Land. Baue eine Station darauf und ziehe eine Straße zur Basis, dann bringen Transporter die Fracht heim',
      'Der Kommandokern braucht ab Stufe 6 auch Titan',
      'Helium-3 lässt die Basis bis 12 statt 8 Stunden weiterlaufen und schickt Fernsonden',
      '"Daten" stehen jetzt im Lager statt in der Ressourcenleiste',
    ],
  },
  {
    version: '0.6.6',
    date: '2026-12-23',
    changes: [
      'Land außer Sicht ist gedämpft. KI-Basen bleiben dort so stehen, wie du sie zuletzt gesehen hast',
      'Wurde eine Sonde abgeschossen, zeigt eine Meldung dorthin',
    ],
  },
  {
    version: '0.6.5',
    date: '2026-12-23',
    changes: [
      'Sonden fliegen jetzt den Weg, den du antippst, und decken nur auf, was sie dabei sehen. Du kannst sie umlenken, anhalten, zurückrufen und mitfliegen',
      'Stellungen, Bosse, KI-Basen und streifende Kreaturen schießen auf Sonden',
    ],
  },
  {
    version: '0.6.4',
    date: '2026-12-23',
    changes: ['Nest, Wrack, Ruinenstadt, Stellung und Boss haben auf der Karte eigene Pixelbilder statt Kreisen mit Buchstaben (im Ring-Tab der Boss)'],
  },
  {
    version: '0.6.3',
    date: '2026-12-23',
    changes: ['Der Nebel ist jetzt ein dunkler Schleier im Pixelstil mit gerastertem Rand, auch im Ring-Tab. Dort sieht man jetzt auch die fliegende Sonde'],
  },
  {
    version: '0.6.2',
    date: '2026-12-23',
    changes: ['Unerforschtes Land liegt jetzt unter treibendem Nebel mit unregelmäßigem Rand statt unter schwarzen Kästen'],
  },
  {
    version: '0.6.1',
    date: '2026-12-23',
    changes: [
      'Die Karte ist dunkel. Tippe auf einen Sektor neben dem erkundeten Land und schicke eine Sonde (kostet Energie, läuft auch, während du weg bist)',
      'Außenposten, Sperren, Straßen und KI-Transporte sind abgebaut, ihre Legierung bekommst du zurück. Außenposten kommen neu als eigene kleine Basen',
    ],
  },
  {
    version: '0.6.0',
    date: '2026-12-23',
    changes: [
      'Außenposten und Sperren auf der Ringkarte: Kreuzung oder Baupunkt antippen',
      'Außenposten erweitern, wie weit du bauen darfst. Sperren zwingen Fremde zum Umweg, mit Vorschau vor dem Bau',
      'KI-Transporte fahren auf den Straßen (beim Herauszoomen), "Weg zeigen" zeichnet deinen Weg zu jedem Ziel',
    ],
  },
  {
    version: '0.5.2',
    date: '2026-12-23',
    changes: [
      'Verschmelzen dauert jetzt etwas: Ein Bautrupp baut, das neue Gebäude wächst über den Teilen',
      'Während des Verschmelzens kann man abbrechen, dann stehen die Teile wieder da',
    ],
  },
  {
    version: '0.5.1',
    date: '2026-12-23',
    changes: [
      'Gebäude verschmelzen: passende Nachbarn leuchten auf, ein Tipp macht daraus ein größeres',
      '4 Wohntürme: Arkologie. 2 Nanoschmelzen nebeneinander: Großschmelze. Reaktor und Spule: Plasmakraftwerk',
      'Ein verschmolzenes Gebäude wird in einem Zug ausgebaut und lässt sich jederzeit wieder trennen',
    ],
  },
  {
    version: '0.5.0',
    date: '2026-12-22',
    changes: [
      'Kühlpumpe (ab Kern 2): steht auf Wasser, Schmelzen daneben gewinnen mehr Legierung',
      'Fabrikator (ab Kern 3): Ausbauten einreihen, sie starten von selbst',
      'Überladungsspule (ab Kern 4): sammelt überschüssige Energie, gezündet gibt es kurz dreifache Produktion',
    ],
  },
  {
    version: '0.4.1',
    date: '2026-12-22',
    changes: [
      'Jedes Gebäude hat ein eigenes Pixelbild, auf der Karte und im Baumenü',
      'Ressource oben antippen: was reinkommt, was verbraucht wird und wodurch',
      'Der Auswahlrahmen umfasst jetzt immer das ganze Gebäude',
    ],
  },
  {
    version: '0.4.0',
    date: '2026-12-22',
    changes: [
      'Gebäude produzieren jetzt, auch wenn die App zu ist (bis 8 Stunden)',
      'Bauen kostet Legierung. Kristall und Legierung sammelst du mit einem Tipp ein',
      'Lagergrenzen und neues Speicherdepot',
      'Ab Kern 4 ein zweiter, ab Kern 7 ein dritter Bautrupp',
      'Fertige Gebäude lassen sich kostenlos versetzen',
    ],
  },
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
