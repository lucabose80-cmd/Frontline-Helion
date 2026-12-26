import { useEffect, useState } from 'react';
import { BUILDINGS } from '../game/buildings.js';
import { mergeHints } from '../game/merge.js';
import { siteOf } from '../game/nests.js';
import { raidPlan } from '../game/raiders.js';
import { roadsFrom } from '../game/roads.js';
import { sortieOffer } from '../game/sortie.js';
import { towerSpot } from '../game/towers.js';

/** Knöpfe des Test-Modus. Sie sind auch bei geschlossenem Sheet da. */
const devButtons = () => [...document.querySelectorAll('.dev-chips .button-grid button')];
const devButton = (name) => devButtons().find((b) => b.textContent.trim() === name);

/** Drückt einen Knopf des Test-Modus. So tut der Schritt genau dasselbe wie der Knopf. */
export function pressDev(name, off = false) {
  const button = devButton(name);
  if (!off || button?.getAttribute('aria-pressed') === 'true') button?.click();
}

/** Schritte zum Hinstellen entfallen, sobald das Gebäude fertig steht. */
export const isDue = (state, { unless }) => !state.base.buildings.some((b) => b.type === unless && b.buildEnd === null);

const middle = (at, { x, y, type }) => ({ x: at.x + x + BUILDINGS[type].w / 2, y: at.y + y + BUILDINGS[type].h / 2 });

/** Wohin ein Schritt springt: { x, y } in Weltkacheln, { nest } oder null, wenn es das nicht gibt. */
export function atTarget(state, world, home, target, now) {
  const { origin } = home;
  if (target === 'rock' || target === 'water') {
    const i = state.base.tiles.findIndex((t) => t.t === target && t.work === undefined);
    return i < 0 ? null : { x: origin.x + (i % state.base.w) + 0.5, y: origin.y + Math.floor(i / state.base.w) + 0.5 };
  }
  if (target === 'roadTower') {
    const [tower] = state.roadTowers;
    if (!tower) return null;
    const { x, y } = towerSpot(state, tower);
    return { x: x + 0.5, y: y + 0.5 };
  }
  if (target === 'home') return { x: origin.x + state.base.w / 2, y: origin.y + state.base.h / 2 };
  if (target === 'raider') {
    // Zuerst das Nest, das die Hauptbasis angreift. Ein unentdecktes Nest deckt der Sprung auf. Geht keins, zeigt das Nest wenigstens den Grund.
    const raids = raidPlan(state).sort((a, b) => (b.target.kind === 'base') - (a.target.kind === 'base'));
    const offers = [...new Set(raids.map((r) => siteOf(r.nest)))].map((nest) => ({ nest, offer: sortieOffer(state, nest, now) })).filter(({ offer }) => offer);
    const ready = offers.find(({ offer }) => !offer.blocker) ?? offers.find(({ offer }) => offer.blocker === 'unseen') ?? offers[0];
    return ready ? { nest: ready.nest } : null;
  }
  // Draußen zuerst: Um die Wachstube dort geht es, nicht um die zu Hause. Am liebsten mit Straßen zur Wahl.
  const posts = [...state.outposts].sort((a, b) => roadsFrom(state, b).length - roadsFrom(state, a).length);
  for (const post of posts) {
    const hit = post.buildings.find((b) => b.type === target);
    if (hit) return middle(post, hit);
  }
  const hit = state.base.buildings.find((b) => b.type === target) ?? mergeHints(state).find((o) => o.type === target);
  return hit ? middle(origin, hit) : null;
}

export function jumpTo(target, { onView, onSpot }) {
  if (target.nest) onSpot('nest', target.nest);
  else onView({ ...target, tile: 28 });
}

/** Knöpfe im Spiel zu einem Eintrag aus tap. */
function inGame(name) {
  if (/^[.[]/.test(name)) return [...document.querySelectorAll(name)];
  const own = new Set(devButtons());
  return [...document.querySelectorAll('button')].filter(
    (b) => !own.has(b) && !b.closest('.test-steps') && (b.getAttribute('aria-label') ?? b.textContent).trim().startsWith(name),
  );
}

/**
 * Lässt leuchten: den Knopf dev im offenen Test-Modus, tap im Spiel und inSheet nur in einem offenen
 * Sheet. Als data-Attribut, weil React fremde Attribute nicht anfasst.
 */
export function useGlow(dev, tap, inSheet) {
  useEffect(() => {
    const clear = (keep) => {
      for (const el of document.querySelectorAll('[data-test-glow]')) if (!keep?.has(el)) delete el.dataset.testGlow;
    };
    const paint = () => {
      const wanted = new Set([
        ...(dev ? [devButton(dev)] : []),
        ...(tap ?? []).flatMap(inGame),
        ...(inSheet ?? []).flatMap(inGame).filter((el) => el.closest('dialog[open]')),
      ]);
      wanted.delete(undefined);
      // Eine laufende Animation an der Auswahl selbst baut deren offene Liste am Handy ständig neu auf.
      for (const el of [...wanted].filter((e) => e.tagName === 'SELECT')) {
        wanted.delete(el);
        wanted.add(el.parentElement);
      }
      clear(wanted);
      for (const el of wanted) if (!('testGlow' in el.dataset)) el.dataset.testGlow = '';
    };
    paint();
    const timer = setInterval(paint, 300);
    return () => {
      clearInterval(timer);
      clear();
    };
  }, [dev, tap, inSheet]);
}

/** Bildschirmpunkt des Sprungziels, wandert beim Wischen mit und verschwindet nach ein paar Sekunden. */
export function useAim(aim, home) {
  const [at, setAt] = useState(null);
  useEffect(() => {
    if (!aim) return undefined;
    const { origin } = home;
    const timer = setInterval(() => {
      const over = Date.now() > aim.until || document.querySelector('dialog[open]');
      if (over) clearInterval(timer);
      setAt(over ? null : (window.__karte?.screenOf(aim.x - origin.x - 0.5, aim.y - origin.y - 0.5) ?? null));
    }, 100);
    return () => {
      clearInterval(timer);
      setAt(null);
    };
  }, [aim, home]);
  return at;
}
