import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { worldToScreen } from '../render/camera.js';
import { worldToBase } from '../game/ring.js';
import { createCrowd, stepCrowd, STEPS_PER_TILE, syncCrowd } from '../render/figures/crowd.js';
import { DEMO_STEPS } from '../render/figures/battle.js';
import { drawFigures, LAYER_PAD } from '../render/figures/draw.js';
import { FINE } from '../render/figures/sprites.js';
import { wayTo } from '../render/movers.js';
import { outsideJobs } from '../game/outposts.js';

const FRAME = 100; // ms je Bild
const IDLE = 120000; // ohne Berührung danach halbe Rate
const MIN_TILE = 14; // darunter sind die Figuren zu klein
/** Figuren je KI-Basis. So weit auseinander, dass nie mehr als zwei zugleich im Bild sind. */
export const AI_FIGURES = 6;

/** Je Auftrag draußen die Kachel des Baufelds, über die der Trupp hinausläuft. */
function exitsOf(state, world, plot) {
  const exits = {};
  for (const work of outsideJobs(state)) {
    if (work.crew === null) continue;
    const first = wayTo(state, world, work)[0];
    const tile = worldToBase(plot.origin, state.base, world, Math.floor(first.x), Math.floor(first.y));
    if (tile) exits[work.key] = { x: tile.x + 0.5, y: tile.y + 0.5 };
  }
  return exits;
}

/**
 * Eine Ebene je Basis (plot: Heimatplatz; die eigene hat plot.own).
 * Zweites, durchsichtiges Canvas über der Karte. Es hat Grafik-Auflösung und wird per CSS
 * auf das Baufeld gelegt. Die Figuren liegen in refs, React erfährt je Bild nichts davon.
 * Die Karte ruft über ref.place() bei jeder Kamerabewegung auf.
 */
export const FigureLayer = forwardRef(function FigureLayer(
  { state, mapRef, view, world, plot, faction, frozen, limit, demo, devMode },
  ref,
) {
  const canvasRef = useRef(null);
  const msRef = useRef(null);
  const live = useRef({ crowd: null, frame: 0, demoStep: null, visible: false, touched: 0 });
  const props = useRef(null);
  props.current = { state, view, world, plot, faction, frozen, demo };

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const { crowd, frame, demoStep, visible } = live.current;
    if (!canvas || !crowd || !visible) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawFigures(ctx, { crowd, faction: props.current.faction, frame, demo: demoStep });
  }, []);

  /** Legt die Ebene passend zur Kamera. */
  const place = useCallback(() => {
    const canvas = canvasRef.current;
    const { view: size, world: ring, plot: at, state: game } = props.current;
    const camera = mapRef.current.camera;
    if (!canvas || !size || !camera) return;
    const { w, h } = game.base;
    const centre = worldToScreen(camera, size, ring, at.origin.x + w / 2, at.origin.y + h / 2);
    const scale = camera.tile / STEPS_PER_TILE;
    const left = centre.x - (w / 2) * camera.tile - LAYER_PAD.x * scale;
    const top = centre.y - (h / 2) * camera.tile - LAYER_PAD.top * scale;
    // Die Zeichenfläche ist doppelt so fein wie die Grafik-Pixel.
    const width = (canvas.width / FINE) * scale;
    const height = (canvas.height / FINE) * scale;
    const seen = left < size.width && top < size.height && left + width > 0 && top + height > 0;
    const was = live.current.visible;
    live.current.visible = camera.tile >= MIN_TILE && seen;
    canvas.style.display = live.current.visible ? '' : 'none';
    canvas.style.transform = `translate(${left}px, ${top}px)`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    if (live.current.visible && !was) paint();
  }, [mapRef, paint]);

  useImperativeHandle(ref, () => ({ place }), [place]);

  // Neue Kolonie oder andere Obergrenze: neu verteilen.
  useEffect(() => {
    const { state: game, world: ring, plot: at } = props.current;
    const options = { now: Date.now(), exits: exitsOf(game, ring, at) };
    live.current.crowd = createCrowd(game, game.seed, limit, options);
    place();
    paint();
  }, [state.seed, limit, place, paint]);

  useEffect(() => {
    if (!live.current.crowd) return;
    syncCrowd(live.current.crowd, state, { now: Date.now(), exits: exitsOf(state, props.current.world, props.current.plot) });
    paint();
  }, [state.base.buildings, state.works, state.clearing, state.outposts, state.people?.staff, paint]);

  useEffect(() => paint(), [faction, paint]);
  useEffect(() => place(), [view, plot, place]);

  useEffect(() => {
    if (!demo) return;
    live.current.demoStep = 0;
  }, [demo]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let skipped = false;
    let spent = 0;
    let measured = 0;
    live.current.touched = performance.now();
    const touch = () => {
      live.current.touched = performance.now();
    };
    const tick = () => {
      const data = live.current;
      const stopped = props.current.frozen || reduced.matches;
      // Kein Zeichnen: außer Sicht, App im Hintergrund, Sheet offen.
      if (!data.visible || !data.crowd || stopped || document.hidden || document.querySelector('dialog[open]')) {
        // Ein eingefrorener Lichtblitz sähe aus wie ein falscher Auswahlrahmen.
        if (data.crowd?.flash) {
          data.crowd.flash = null;
          paint();
        }
        return;
      }
      skipped = !skipped;
      if (skipped && performance.now() - data.touched > IDLE) return;
      const start = performance.now();
      // Nach einer Pause genau einen Schritt, nichts wird nachgeholt.
      stepCrowd(data.crowd, Date.now());
      data.frame++;
      if (data.demoStep !== null && ++data.demoStep >= DEMO_STEPS) data.demoStep = null;
      paint();
      spent += performance.now() - start;
      if (++measured === 10) {
        if (msRef.current) msRef.current.textContent = `${(spent / 10).toFixed(1)} ms Figuren`;
        spent = 0;
        measured = 0;
      }
    };
    const timer = setInterval(tick, FRAME);
    window.addEventListener('pointerdown', touch);
    window.addEventListener('keydown', touch);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
    };
  }, [paint]);

  // Für den Rauchtest.
  useEffect(() => {
    if (!devMode || !plot.own) return undefined;
    window.__figuren = {
      frames: () => live.current.frame,
      count: () => live.current.crowd?.figures.length ?? 0,
      working: () => live.current.crowd?.figures.filter((f) => f.working).length ?? 0,
    };
    return () => delete window.__figuren;
  }, [devMode, plot.own]);

  const { w, h } = state.base;
  return (
    <>
      <canvas
        ref={canvasRef}
        className="figure-layer"
        data-testid={plot.own ? 'figures' : 'figures-ai'}
        aria-hidden="true"
        width={(w * STEPS_PER_TILE + 2 * LAYER_PAD.x) * FINE}
        height={(h * STEPS_PER_TILE + LAYER_PAD.top + LAYER_PAD.bottom) * FINE}
      />
      {devMode && plot.own && <output ref={msRef} className="fps fps--figures" />}
    </>
  );
});
