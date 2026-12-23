import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { aiBaseAt } from '../game/ai.js';
import { neighbourSectors, sectorOf, sectorRect } from '../game/explore.js';
import { worldToBase } from '../game/ring.js';
import { clampCamera, fitCamera, homeCamera, pan, screenToWorld, settle, worldToScreen, zoomAt } from '../render/camera.js';
import { drawWorld, SITE_KINDS } from '../render/drawWorld.js';
import { FACTIONS } from '../render/figures/sprites.js';
import { AI_FIGURES, FigureLayer } from './FigureLayer.jsx';
import { PixelIcon } from './PixelIcon.jsx';
import { aiSite } from './SiteSheet.jsx';

const DRAG = 8; // px, ab hier ist es ein Wischen
const HIT = 20; // halbe Trefferfläche eines Symbols
const BUILD_TILE = 24; // darunter zoomt ein Tipp aufs Baufeld erst heran
const ZOOM_STEP = 1.5;
const FRICTION = 0.004; // Nachlauf: Anteil je ms
const REVEAL = 1000; // ms, bis ein aufgedeckter Sektor hell ist
const DRIFT_FRAME = 250; // ms je Bild, solange Nebel im Bild treibt

/** Liegt im Bildausschnitt (oder knapp daneben) Unerforschtes? */
function fogInView({ view, world, explored }, camera) {
  const reach = 8; // so weit reicht der Rand ins erkundete Land
  const halfW = view.width / camera.tile / 2 + reach;
  const halfH = view.height / camera.tile / 2 + reach;
  for (let y = camera.y - halfH; ; y += 20) {
    for (let x = camera.x - halfW; ; x += 16) {
      const at = Math.min(camera.x + halfW, x);
      if (at >= 0 && at < world.w && !explored.includes(sectorOf(world, at, Math.min(camera.y + halfH, y)))) return true;
      if (x >= camera.x + halfW) break;
    }
    if (y >= camera.y + halfH) return false;
  }
}

/**
 * Die Weltkarte. Die Kamera liegt in einem ref (mapRef), gezeichnet wird nur bei Änderungen.
 * mapRef gehört der App, damit die Ansicht beim Wechsel der Tabs erhalten bleibt.
 */
export function WorldMap({ mapRef, seed, world, homes, home, base, now, selected, onTile, onSite, onDark, showFps, devMode, state, figures, stalled, extras, ghost, focus, onGhost, lines, fit }) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const fpsRef = useRef(null);
  const frameRef = useRef(0);
  const inertiaRef = useRef(null);
  const sceneRef = useRef(null);
  const [view, setView] = useState(null);
  const layers = useRef(new Map()); // Figuren-Ebenen je Heimatplatz
  const accent = FACTIONS[figures.faction].accent;
  const { explored, probe } = state;
  const reveal = useRef({ seed, known: explored, from: null });
  sceneRef.current = { world, homes, home, base, selected, stalled, extras, ghost, now, view, accent, onGhost, explored, probe, lines };

  const draw = useCallback(() => {
    frameRef.current = 0;
    const scene = sceneRef.current;
    const canvas = canvasRef.current;
    const map = mapRef.current;
    if (!scene.view || !canvas || !map.camera) return;
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(scene.view.width * ratio);
    const height = Math.round(scene.view.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    let fading = null;
    const { from } = reveal.current;
    if (from) {
      const alpha = 1 - (performance.now() - from.since) / REVEAL;
      if (alpha > 0) fading = { explored: from.explored, alpha };
      else reveal.current.from = null;
    }
    // Bei "Bewegung reduzieren" steht der Nebel.
    const time = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : performance.now();
    drawWorld(ctx, { ...scene, camera: map.camera, ratio, fading, time });
    for (const layer of layers.current.values()) layer.place();
    if (fading && !frameRef.current) frameRef.current = requestAnimationFrame(draw);
  }, [mapRef]);

  const redraw = useCallback(() => {
    if (!frameRef.current) frameRef.current = requestAnimationFrame(draw);
  }, [draw]);

  const stopInertia = () => {
    cancelAnimationFrame(inertiaRef.current);
    inertiaRef.current = null;
  };

  const move = useCallback(
    (camera) => {
      mapRef.current.camera = camera;
      redraw();
    },
    [mapRef, redraw],
  );

  useLayoutEffect(() => {
    const box = boxRef.current;
    const measure = () => setView({ width: box.clientWidth, height: box.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // Neue Kolonie oder erster Start: auf die eigene Basis.
  useLayoutEffect(() => {
    if (!view?.width) return;
    const map = mapRef.current;
    if (map.seed !== seed) {
      map.seed = seed;
      map.camera = homeCamera(home.origin, base, view, world);
    } else map.camera = clampCamera(map.camera, view, world);
    redraw();
  }, [view, seed, world, home, base.w, base.h, mapRef, redraw]);

  // Zu einer Kachel des Baufelds springen (z. B. aus dem Trupp-Sheet).
  useEffect(() => {
    if (!focus || !view) return;
    const { x, y } = focus;
    const tile = Math.max(mapRef.current.camera.tile, BUILD_TILE);
    move(clampCamera({ x: home.origin.x + x, y: home.origin.y + y, tile }, view, world));
  }, [focus]);

  // Aufgedeckter Nebel löst sich in etwa einer Sekunde auf.
  useEffect(() => {
    const last = reveal.current;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const opened = last.seed === seed && explored.some((id) => !last.known.includes(id));
    const from = opened && !still ? { explored: last.known, since: performance.now() } : null;
    if (last.seed !== seed || last.known !== explored) reveal.current = { seed, known: explored, from };
    redraw();
  }, [seed, explored, redraw]);

  // Der Nebel treibt, aber nur sichtbar, im Vordergrund und ohne offenes Sheet.
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timer = setInterval(() => {
      const scene = sceneRef.current;
      const { camera } = mapRef.current;
      if (!scene.view || !camera || still.matches || document.hidden || document.querySelector('dialog[open]')) return;
      if (fogInView(scene, camera)) redraw();
    }, DRIFT_FRAME);
    return () => clearInterval(timer);
  }, [mapRef, redraw]);

  // Die Kamera so stellen, dass ein Weg ganz zu sehen ist.
  useEffect(() => {
    if (!fit || !view) return;
    stopInertia();
    move(fitCamera(fit.points, view, world));
  }, [fit]);

  // Im Sekundentakt, weil in den KI-Basen immer gebaut wird.
  useEffect(() => redraw(), [base.buildings, selected, stalled, ghost, now, accent, probe, lines, redraw]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      stopInertia();
    },
    [],
  );

  useEffect(() => {
    if (!showFps) return undefined;
    let id;
    let frames = 0;
    let since = performance.now();
    const loop = (time) => {
      draw();
      frames++;
      if (time - since >= 500) {
        fpsRef.current.textContent = `${Math.round((frames * 1000) / (time - since))} Bilder/s`;
        frames = 0;
        since = time;
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [showFps, draw]);

  // Für den Rauchtest: wo liegt was am Bildschirm?
  useEffect(() => {
    if (!devMode || !view) return undefined;
    const at = (x, y) => {
      const rect = canvasRef.current.getBoundingClientRect();
      const p = worldToScreen(mapRef.current.camera, view, world, x, y);
      return { x: rect.left + p.x, y: rect.top + p.y };
    };
    const known = new Set(explored);
    window.__karte = {
      camera: () => ({ ...mapRef.current.camera }),
      screenOf: (x, y) => at(home.origin.x + x + 0.5, home.origin.y + y + 0.5),
      sites: () =>
        world.sites
          .filter((s) => SITE_KINDS.includes(s.kind) && known.has(sectorOf(world, s.x, s.y)))
          .map((s) => ({ kind: s.kind, ...at(s.x + 1, s.y + 1) })),
      // Dunkle Sektoren neben erkundeten.
      adjacent: () => [...new Set(explored.flatMap((id) => neighbourSectors(world, id)))].filter((id) => !known.has(id)),
      // Stellt die Mitte eines Sektors in die Bildmitte und gibt sie zurück.
      sectorAt: (id, tile) => {
        const rect = sectorRect(world, id);
        const [x, y] = [rect.x + rect.w / 2, rect.y + rect.h / 2];
        move(clampCamera({ x, y, tile }, view, world));
        return at(x, y);
      },
      // Springt zur ersten KI-Basis und gibt ihre Bildschirmmitte zurück.
      showAi: (tile) => {
        const { x, y } = aiSite(homes[0], base, world);
        move(clampCamera({ x, y, tile }, view, world));
        return at(x, y);
      },
    };
    return () => delete window.__karte;
  }, [devMode, view, world, homes, home, base, explored, mapRef, move]);

  const goHome = () => {
    stopInertia();
    move(homeCamera(home.origin, base, view, world));
  };
  const zoom = (factor, px = view.width / 2, py = view.height / 2) => {
    stopInertia();
    const next = zoomAt(mapRef.current.camera, view, world, factor, px, py);
    move(settle(next, view, world, window.devicePixelRatio || 1));
  };

  function tap(px, py) {
    const camera = mapRef.current.camera;
    const point = screenToWorld(camera, view, world, px, py);
    const tile = worldToBase(home.origin, base, world, Math.floor(point.x), Math.floor(point.y));
    if (tile) {
      if (camera.tile < BUILD_TILE) zoom(BUILD_TILE / camera.tile, px, py);
      // Erst nach diesem Ereignis öffnen, sonst schließt "closedby" das neue Sheet gleich wieder.
      else setTimeout(() => onTile(tile));
      return;
    }
    // Dann eine fremde Basis, das nächste Symbol in Reichweite und zuletzt ein dunkler Sektor.
    const near = (x, y) => {
      const at = worldToScreen(camera, view, world, x, y);
      return Math.hypot(at.x - px, at.y - py);
    };
    const known = (x, y) => explored.includes(sectorOf(world, x, y));
    const other = homes.findIndex(
      (h) => !h.own && explored.includes(h.sector) && worldToBase(h.origin, base, world, Math.floor(point.x), Math.floor(point.y)),
    );
    if (other >= 0) {
      setTimeout(() => onSite(aiSite(homes[other], base, world)));
      return;
    }
    let best = null;
    let bestDistance = HIT;
    const offer = (target, x, y) => {
      const distance = near(x, y);
      if (distance <= bestDistance) {
        best = target;
        bestDistance = distance;
      }
    };
    for (const site of world.sites) {
      if (SITE_KINDS.includes(site.kind) && known(site.x, site.y)) {
        offer({ kind: site.kind, key: site.key, x: site.x + 1, y: site.y + 1 }, site.x + 1, site.y + 1);
      }
    }
    if (best) setTimeout(() => onSite(best));
    else if (point.x >= 0 && point.x < world.w && !known(point.x, point.y)) {
      const sector = sectorOf(world, point.x, point.y);
      setTimeout(() => onDark(sector));
    }
  }

  // Gesten: ein Finger wischt, zwei zoomen.
  useEffect(() => {
    const canvas = canvasRef.current;
    const pointers = new Map();
    let gesture = null;

    const local = (e) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const pinch = () => {
      const [a, b] = [...pointers.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, size: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
    };
    const ratio = () => window.devicePixelRatio || 1;

    /** Kachel des eigenen Baufelds unter einem Punkt, sonst null. */
    const baseTile = (p) => {
      const { view: size, world: ring, home: own, base: field } = sceneRef.current;
      const at = screenToWorld(mapRef.current.camera, size, ring, p.x, p.y);
      return worldToBase(own.origin, field, ring, Math.floor(at.x), Math.floor(at.y));
    };
    /** Liegt der Punkt auf dem Umriss? Dann wird er gezogen statt der Karte. */
    const onOutline = (p) => {
      const outline = sceneRef.current.ghost;
      const tile = outline && baseTile(p);
      return Boolean(tile) && outline.cells.some((c) => c.x === tile.x && c.y === tile.y);
    };

    const down = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      const moving = inertiaRef.current !== null;
      stopInertia();
      const point = local(e);
      pointers.set(e.pointerId, point);
      if (pointers.size === 1) {
        // Ein Finger auf der noch gleitenden Karte hält sie nur an.
        gesture = { start: point, tap: !moving, drag: false, ghost: onOutline(point), samples: [{ ...point, t: e.timeStamp }] };
      } else if (pointers.size === 2) {
        gesture = { tap: false, drag: true, pinch: pinch() };
      }
    };

    const moveHandler = (e) => {
      const previous = pointers.get(e.pointerId);
      if (!previous || !gesture) return;
      const point = local(e);
      pointers.set(e.pointerId, point);
      const { view: size, world: ring } = sceneRef.current;
      if (pointers.size >= 2) {
        const next = pinch();
        let camera = zoomAt(mapRef.current.camera, size, ring, next.size / gesture.pinch.size, next.x, next.y);
        camera = pan(camera, size, ring, next.x - gesture.pinch.x, next.y - gesture.pinch.y);
        gesture.pinch = next;
        move(camera);
        return;
      }
      if (gesture.ghost) {
        if (!gesture.drag && Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) < DRAG) return;
        gesture.drag = true;
        gesture.tap = false;
        const tile = baseTile(point);
        if (tile) sceneRef.current.onGhost(tile);
        return;
      }
      if (!gesture.drag) {
        if (Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) < DRAG) return;
        gesture.drag = true;
        gesture.tap = false;
        move(pan(mapRef.current.camera, size, ring, point.x - gesture.start.x, point.y - gesture.start.y));
      } else {
        move(pan(mapRef.current.camera, size, ring, point.x - previous.x, point.y - previous.y));
      }
      gesture.samples.push({ ...point, t: e.timeStamp });
      while (gesture.samples.length > 2 && e.timeStamp - gesture.samples[0].t > 100) gesture.samples.shift();
    };

    const glide = (vx, vy) => {
      let last = performance.now();
      const step = (time) => {
        const dt = Math.min(32, Math.max(0, time - last));
        last = time;
        const { view: size, world: ring } = sceneRef.current;
        move(pan(mapRef.current.camera, size, ring, vx * dt, vy * dt));
        const keep = Math.max(0, 1 - FRICTION * dt);
        vx *= keep;
        vy *= keep;
        inertiaRef.current = Math.hypot(vx, vy) > 0.03 ? requestAnimationFrame(step) : null;
      };
      inertiaRef.current = requestAnimationFrame(step);
    };

    const end = (e) => {
      if (!pointers.delete(e.pointerId) || !gesture) return;
      const { view: size, world: ring } = sceneRef.current;
      if (pointers.size === 1) {
        // Nach dem Zoomen wischt der verbliebene Finger weiter.
        move(settle(mapRef.current.camera, size, ring, ratio()));
        const [point] = pointers.values();
        gesture = { start: point, tap: false, drag: true, samples: [{ ...point, t: e.timeStamp }] };
        return;
      }
      if (pointers.size > 0) return;
      const done = gesture;
      gesture = null;
      if (e.type === 'pointercancel' || (done.ghost && done.drag)) return;
      if (done.tap) {
        const point = local(e);
        tapRef.current(point.x, point.y);
      } else if (done.samples?.length > 1) {
        const first = done.samples[0];
        const last = done.samples.at(-1);
        const dt = last.t - first.t;
        // Nur wer beim Loslassen noch in Bewegung war, bekommt Nachlauf.
        if (dt > 0 && e.timeStamp - last.t < 60) glide((last.x - first.x) / dt, (last.y - first.y) / dt);
      }
    };

    const wheel = (e) => {
      e.preventDefault();
      const point = local(e);
      zoomRef.current(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)), point.x, point.y);
    };
    // Ohne das folgt dem Antippen ein "click", der schon im geöffneten Sheet landen kann.
    const stopClick = (e) => e.cancelable && e.preventDefault();

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', moveHandler);
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', wheel, { passive: false });
    canvas.addEventListener('touchend', stopClick, { passive: false });
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', moveHandler);
      canvas.removeEventListener('pointerup', end);
      canvas.removeEventListener('pointercancel', end);
      canvas.removeEventListener('wheel', wheel);
      canvas.removeEventListener('touchend', stopClick);
    };
  }, [mapRef, move]);

  // Die Gesten-Handler leben länger als ein Rendern.
  const tapRef = useRef(tap);
  const zoomRef = useRef(zoom);
  tapRef.current = tap;
  zoomRef.current = zoom;

  function onKeyDown(e) {
    const step = 64;
    const keys = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (keys[e.key]) {
      stopInertia();
      move(pan(mapRef.current.camera, view, world, ...keys[e.key]));
    } else if (e.key === '+') zoom(ZOOM_STEP);
    else if (e.key === '-') zoom(1 / ZOOM_STEP);
    else return;
    e.preventDefault();
  }

  return (
    <div className="board" ref={boxRef}>
      <canvas
        ref={canvasRef}
        className="board__canvas"
        data-testid="world-map"
        role="application"
        tabIndex={0}
        aria-label="Weltkarte. Pfeiltasten verschieben, Plus und Minus zoomen."
        onKeyDown={onKeyDown}
      />
      {figures.shown &&
        view &&
        homes
          // In dunklen Sektoren gibt es keine Figuren.
          .filter((plot) => explored.includes(plot.sector))
          .map((plot) => (
          <FigureLayer
            key={plot.sector}
            ref={(layer) => {
              if (!layer) return undefined;
              layers.current.set(plot.sector, layer);
              return () => layers.current.delete(plot.sector);
            }}
            mapRef={mapRef}
            view={view}
            world={world}
            plot={plot}
            devMode={devMode}
            frozen={figures.frozen}
            {...(plot.own
              ? { state, faction: figures.faction, limit: figures.limit, demo: figures.demo }
              : {
                  state: { seed: plot.index, lastTick: now, base: aiBaseAt(plot.ai, now).base },
                  faction: plot.faction,
                  limit: AI_FIGURES,
                  demo: 0,
                })}
          />
        ))}
      {showFps && <output ref={fpsRef} className="fps" />}
      <div className="map-buttons">
        <button type="button" aria-label="Meine Basis" title="Meine Basis" onClick={goHome}>
          <PixelIcon id="home" size={24} />
        </button>
        <button type="button" aria-label="Vergrößern" onClick={() => zoom(ZOOM_STEP)}>
          +
        </button>
        <button type="button" aria-label="Verkleinern" onClick={() => zoom(1 / ZOOM_STEP)}>
          −
        </button>
      </div>
    </div>
  );
}
