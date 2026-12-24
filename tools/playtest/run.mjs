// --offen: Hauptbasis ohne Türme und Wachstube
// npm run playtest -- --days 7 --bots bauer,sparer,gelegen,chaot --seeds 1-5 --faction aurora,ferron,vanta,kael
import { FACTION_IDS } from '../../src/game/factions.js';
import { BOTS, play } from './bots.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] : fallback;
};
const days = Number(option('days', '7'));
const bots = option('bots', Object.keys(BOTS).join(',')).split(',');
const factions = option('faction', FACTION_IDS[0]).split(',');
const [first, last = first] = option('seeds', '1-5').split('-').map(Number);

const open = args.includes('--offen');

let failed = false;
for (const faction of factions) {
  for (const name of bots) {
    for (let seed = first; seed <= last; seed++) {
      const r = play(name, seed, days, faction, open);
      // Zwei gleiche Läufe müssen denselben Stand ergeben.
      if (seed === first && JSON.stringify(play(name, seed, days, faction, open).state) !== JSON.stringify(r.state)) {
        r.errors.push('zwei gleiche Läufe weichen ab');
      }
      console.log(`${name} · ${faction} (Seed ${seed})\n  ${r.rows.join(' | ')}`);
      console.log(
        `  Besuche mit Hunger ${Math.round((100 * r.hungry) / r.visits)} % · längste Pause ${(r.gap / 3600000).toFixed(1)} h · Besuche mit Mangel ${Math.round((100 * r.short) / r.visits)} % · ` +
          `Legierung voll ${Math.round((100 * r.full) / r.visits)} % · Trupp 2 ab Tag ${r.crewDay[2] ?? '-'}, Trupp 3 ab Tag ${r.crewDay[3] ?? '-'} · ` +
          `Auslastung ${Math.round((100 * r.busy) / r.slots)} % · nie gebaut: ${r.never.join(', ') || '-'}`,
      );
      console.log(
        `  Zündungen je Tag ${(r.boosts / days).toFixed(1)} · Starts aus der Warteschlange ${r.queued} · gekühlte Schmelzen ${r.cooled}` +
          ` · gesehen ${Math.round(100 * r.known)} % · Sonden ${r.sent}, verloren ${r.lost} · verschmolzen ${r.merges}-mal, am Ende: ${r.merged.join(', ') || '-'} · investiert ${Math.round(r.invested / 1000)}k`,
      );
      console.log(`  draußen: ${r.outer}`);
      console.log(
        `  Überfälle: ${r.raidsWon} abgewehrt, ${r.raidsLost} kamen durch · unterbrochen höchstens ` +
          `${r.raidTime ? Math.round((100 * r.cutTime) / r.raidTime) : 0} % der Zeit · Leistung der Stationen ø ${r.raidTime ? Math.round((100 * r.output) / r.raidTime) : 100} % · ${r.state.roadTowers.length} Straßentürme`,
      );
      console.log(`  Hauptbasis: ${r.homeWon} Angriffe abgewehrt, ${r.homeLost} kamen durch · Leistung der Gebäude am Ende ${Math.round(100 * r.works)} %`);
      console.log(`  Außenposten: ${r.posts.join(' · ') || '-'}`);
      for (const error of r.errors) console.log(`  FEHLER: ${error}`);
      failed ||= r.errors.length > 0;
    }
  }
}
process.exit(failed ? 1 : 0);
