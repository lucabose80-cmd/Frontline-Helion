import { useEffect, useState } from 'react';
import { BUILDINGS } from '../game/buildings.js';
import { mergeHints } from '../game/merge.js';
import { raidPlan } from '../game/raiders.js';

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
export function atTarget(state, world, home, target) {
  const { origin } = home;
  if (target === 'home') return { x: origin.x + state.base.w / 2, y: origin.y + state.base.h / 2 };
  if (target === 'raider') {
    const [raid] = raidPlan(state);
    return raid ? { nest: raid.nest.replace('home/', '') } : null;
  }
  // Draußen zuerst: Um die Wachstube dort geht es, nicht um die zu Hause.
  for (const post of state.outposts) {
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
      clear(wanted);
      for (const el of wanted) el.dataset.testGlow = '';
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
