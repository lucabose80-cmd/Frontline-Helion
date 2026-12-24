// Eigene Namen der Fraktionen, vom Inhaber bestätigt. Was fehlt, heißt wie bei allen. Aurora behält bis zur
// Fraktionswahl die allgemeinen Namen. Quelle: FRAKTIONEN-PLAN.md, Abschnitt 11.
export const FACTION_NAMES = {
  ferron: {
    plasma: 'Stachelturm',
    habitat: 'Drohnenstock',
    core: 'Schwarmkern',
    drill: 'Fräsdrohne',
    smelter: 'Schmelzwabe',
    reactor: 'Reaktorzelle',
    pump: 'Saugrüssel',
    coil: 'Funkenspinne',
    depot: 'Speicherwaben',
    command: 'Schwarmknoten',
    turret: 'Stachelkugel',
    megasmelter: 'Schmelzstock',
    plasmaplant: 'Gewitterzelle',
    titanmine: 'Titanfresser',
    collector: 'Heliumsauger',
  },
  vanta: {
    plasma: 'Dornturm',
    core: 'Schattenkern',
    habitat: 'Schlupfwinkel',
    hydro: 'Pilzkeller',
    recycler: 'Zisterne',
    drill: 'Stollen',
    reactor: 'Dunkelmeiler',
    fabricator: 'Stille Werkstatt',
    coil: 'Schwarzzelle',
    depot: 'Geheimlager',
    command: 'Deckadresse',
    turret: 'Bodendorn',
    guard: 'Wachkeller',
    arcology: 'Schattenviertel',
    plasmaplant: 'Dunkelkraftwerk',
    titanmine: 'Titanstollen',
    collector: 'Heliumfalle',
    smelter: 'Schwarzmarkt',
  },
  kael: {
    plasma: 'Geschützstand',
    core: 'Sturmkern',
    habitat: 'Wohncontainer',
    recycler: 'Feldfilter',
    drill: 'Schlagbohrer',
    smelter: 'Feldschmiede',
    reactor: 'Feldreaktor',
    pump: 'Pumpwerk',
    fabricator: 'Baudock',
    coil: 'Zündspule',
    depot: 'Containerhof',
    command: 'Lagerkommando',
    turret: 'Lagergeschütz',
    guard: 'Mannschaftsbunker',
    arcology: 'Containerburg',
    megasmelter: 'Kriegsschmiede',
    plasmaplant: 'Sturmkraftwerk',
    titanmine: 'Titanwerk',
    collector: 'Heliumtank',
    hydro: 'Nachschublager',
  },
};

/** Eigener Name der Fraktion look für ein Bauwerk, sonst null. */
export const factionName = (look, type) => FACTION_NAMES[look]?.[type] ?? null;

/** Trennstelle für Namen, die auf schmalen Karten umbrechen müssen. */
const SOFT = { Mannschaftsbunker: 'Mannschafts\u00adbunker' };
export const softName = (name) => SOFT[name] ?? name;
