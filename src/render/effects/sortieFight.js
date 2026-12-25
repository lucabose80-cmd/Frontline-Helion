import { SORTIE_MS } from '../../game/balance.js';
import { wetness } from '../../game/dry.js';
import { siteOf } from '../../game/nests.js';
import { tilePath } from '../../game/paths.js';
import { HOME } from '../../game/places.js';
import { pathLength, pointAlong } from '../../game/route.js';
import { homePlot } from '../../game/sight.js';
import { badge } from '../badge.js';
import { worldToScreen } from '../camera.js';
import { broodOf, drawBeast } from '../figures/beast.js';
import { paintGuard, WAIST } from '../figures/guard.js';
import { FACTIONS } from '../figures/sprites.js';
import { ATTACKS } from './attacks.js';
import { box, LINE } from './strokes.js';

// Der Gegenschlag auf der Karte: Die Wache läuft zum Nest, kämpft dort und kehrt zurück. Am Nest stürmen
// Tiere heraus, die Wachen weichen aus, schießen und schlagen Bisse mit dem Schild ab. Reine Anzeige aus der
// Uhrzeit, das Ergebnis steht beim Start fest.

const MARCH = 1; // Kacheln je Sekunde, so schnell sieht man die Wache zum Nest laufen
const BESIDE = 2; // Kacheln vor dem Nest bleibt sie stehen
const SPREAD_MS = 2500; // so lange dauert es, bis alle ihren Platz haben
const BEAST_MS = 4200; // ein Tier vom Schlüpfen bis zum Umfallen
const ways = new Map();

/** Weg einer Elitewache von ihrer Wachstube zum Nest. */
function wayOf(state, world, { nest, house, place, start }) {
  const key = `${state.seed}/${house}/${start}`;
  let way = ways.get(key);
  if (!way) {
    const site = world.sites.find((s) => s.key === siteOf(nest));
    const post = place === HOME ? homePlot(state, world) : state.outposts.find((o) => o.id === place);
    if (!site || !post) return null;
    if (ways.size >= 16) ways.delete(ways.keys().next().value);
    ways.set(key, (way = { points: tilePath(world, post, site.x, site.y, wetness(state, world)).points, site }));
  }
  return way;
}

/** Wo ein Gegenschlag gerade steht: unterwegs oder im Kampf. null, wenn er vorbei ist. */
function phaseOf(state, world, sortie, now) {
  const age = now - sortie.start;
  const left = 2 * SORTIE_MS - age;
  const way = age >= 0 && left > 0 ? wayOf(state, world, sortie) : null;
  if (!way) return null;
  const length = Math.max(1, pathLength(way.points) - BESIDE);
  // Kurze Wege laufen sie zügig und kämpfen dafür länger, sonst träten sie auf der Stelle.
  const march = Math.min(SORTIE_MS * 0.9, (length / MARCH) * 1000);
  const share = Math.min(1, age / march, left / march);
  return { ...way, age, left, length, march, share, fights: share === 1 };
}

/** Kämpft gerade eine Wache an diesem Nest? Dann sind seine Bewohner mitten im Getümmel. */
export const isFightingAt = (state, world, nest, now) => state.sorties.some((s) => siteOf(s.nest) === nest && phaseOf(state, world, s, now)?.fights);

/** Sekunden bis zum Ankommen, damit der Test-Modus die Wache ans Nest setzen kann. 0, wenn sie schon da ist. */
export const marchLeft = (state, world, sortie, now) => {
  const phase = phaseOf(state, world, sortie, now);
  return phase && !phase.fights && phase.age < phase.left ? phase.march - phase.age : 0;
};

const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const ease = (t) => Math.min(1, Math.max(0, t));

/** Wo die drei Wachen und ihre Gegner jetzt sind. */
function skirmish({ site, points, length, share, age, left, march }, now) {
  const arrived = pointAlong(points, share * length);
  const nest = { x: site.x + 1, y: site.y + 1 };
  // Gekämpft wird immer vor dem Maul, unterhalb des Nests: Dort sieht man es, egal von wo sie kommen.
  const out = (along, side) => ({ x: nest.x + side, y: nest.y + along });
  const settled = ease(Math.min(age - march, left - march) / SPREAD_MS);
  const t = now / 1000;
  return [-1, 0, 1].map((n) => {
    // Sie bleiben nicht stehen: vor und zurück, zur Seite, jede in ihrem Takt.
    const step = { along: 3.1 + 0.5 * Math.sin(t * 1.7 + n * 2.1), side: n * 1.25 + 0.55 * Math.sin(t * 1.1 + n * 4) };
    const guard = mix(arrived, out(step.along, step.side), settled);
    const clock = now + (n + 1) * (BEAST_MS / 3);
    const turn = Math.floor(clock / BEAST_MS);
    const u = (clock % BEAST_MS) / BEAST_MS;
    // Jedes dritte kommt bis heran und beißt, die anderen fallen auf halbem Weg.
    const bites = (turn + n + 3) % 3 === 0;
    const from = out(0.6, n * 0.5 + (((turn * 7) % 5) - 2) * 0.3);
    const reach = mix(from, guard, bites ? 0.82 : 0.55);
    const at = mix(from, reach, ease((u - 0.12) / (bites ? 0.55 : 0.48)));
    const beast = settled < 1 ? null : { at, u, n: 10 + ((turn * 3 + n + 3) % 20), bites };
    return { n, guard, beast, nest, settled, walking: settled < 1 || Math.abs(Math.cos(t * 1.7 + n * 2.1)) > 0.75 };
  });
}

/** Schild, der einen Biss abfängt: ein kurzes Aufleuchten vor der Wache. */
function parry(ctx, at, toward, u) {
  const side = toward.x < at.x ? -1 : 1;
  for (const [x, y, w, h] of [[7, -11, 2, 4], [9, -7, 2, 6], [7, -1, 2, 4]]) {
    box(ctx, LINE, at.x + side * x * u, at.y + (y + h / 2) * u, (w + 2) * u, (h + 2) * u);
    box(ctx, '#c8f7ff', at.x + side * x * u, at.y + (y + h / 2) * u, w * u, h * u);
  }
}

/** Elitewachen beim Gegenschlag: hin, am Nest kämpfen und zurück. Ein Rückblick zeigt sie nicht, sie gehören zu heute. */
export function sortieMovers({ state, world, camera, view, now, faction, replay }) {
  if (replay) return [];
  return state.sorties.flatMap((sortie) => {
    const phase = phaseOf(state, world, sortie, now);
    if (!phase) return [];
    const { points, length, share, age, left, fights, site } = phase;
    const at = pointAlong(points, share * length);
    const ahead = pointAlong(points, share * length + (age < left ? 1 : -1));
    const dot = (ctx, p) => {
      box(ctx, '#04060b', p.x, p.y, 8);
      box(ctx, FACTIONS[faction].palette.a, p.x, p.y, 6);
    };
    // Wer das ist und warum er nicht zu Hause steht.
    const label = (ctx, p, tile, u) => badge(ctx, p.x - 0.7 * tile, p.y - 26 * u, `Gegenschlag, zurück in ${Math.ceil(left / 60000)} min`, FACTIONS[faction].accent);
    if (!fights) {
      return [-1, 0, 1].map((n) => ({
        x: at.x + n * 0.7,
        y: at.y + (n ? 0.25 : -0.3),
        paint(ctx, p, { tile }, frame) {
          const u = Math.max(1, tile / 16);
          if (tile < 8) return dot(ctx, p);
          if (n === 1) label(ctx, p, tile, u);
          paintGuard(ctx, faction, (frame >> 1) % 2 ? 'walkA' : 'walkB', ahead.x < at.x, p, u);
        },
      }));
    }
    const brood = broodOf(site.key);
    const attack = ATTACKS.guard[faction];
    const fighters = skirmish(phase, now);
    // Das Schild steht fest unter dem Getümmel und verdeckt nichts.
    const sign = {
      x: site.x + 1,
      y: site.y + 5.4,
      paint(ctx, p, { tile }) {
        if (tile >= 8) badge(ctx, p.x, p.y, `Gegenschlag, zurück in ${Math.ceil(left / 60000)} min`, FACTIONS[faction].accent);
      },
    };
    return [sign, ...fighters.flatMap(({ n, guard, beast, nest, walking }) => {
      const items = [];
      // Schussbild: Die Wache feuert, solange ihr Gegner läuft.
      const beat = beast && beast.u > 0.3 && beast.u < 0.84 ? Math.floor(((beast.u - 0.3) / 0.54) * attack.cycle) : null;
      if (beast) {
        items.push({
          x: beast.at.x,
          y: beast.at.y,
          paint(ctx, p, { tile }, frame) {
            if (tile < 8) return;
            const grow = ease(beast.u / 0.12);
            const dying = ease((beast.u - 0.76) / 0.24);
            const hit = beast.u > 0.6 && beast.u < 0.76 && frame % 3 !== 0;
            const biting = beast.bites && beast.u > 0.62 && beast.u < 0.76;
            drawBeast(ctx, p, tile, frame, { brood, n: beast.n, pose: biting ? 'eat' : 'walk', left: guard.x < beast.at.x, grow, hit, dying });
          },
        });
      }
      items.push({
        x: guard.x,
        y: guard.y,
        paint(ctx, p, { tile }, frame) {
          if (tile < 8) return dot(ctx, p);
          const u = Math.max(1.3, tile / 16);
          const foe = worldToScreen(camera, view, world, beast ? beast.at.x : nest.x, beast ? beast.at.y : nest.y);
          const flip = foe.x < p.x;
          const aims = beat !== null && (attack.aims?.(beat) ?? true);
          const pose = aims ? 'shoot' : walking ? ((frame >> 1) % 2 ? 'walkA' : 'walkB') : 'stand';
          paintGuard(ctx, faction, pose, flip, p, u, beat !== null && attack.bare);
          if (beat !== null) attack.draw(ctx, { from: { x: p.x + (flip ? -4 : 4) * u, y: p.y - (WAIST - 1) * u }, to: foe, u, beat, power: 0 });
          if (beast?.bites && beast.u > 0.64 && beast.u < 0.74) parry(ctx, p, foe, u);
        },
      });
      return items;
    })];
  });
}
