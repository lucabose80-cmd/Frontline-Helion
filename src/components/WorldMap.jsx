import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { aiBaseAt } from '../game/ai.js';
import { bossesOf, bossSighting } from '../game/boss.js';
import { sectorRect } from '../game/explore.js';
import { probeAt } from '../game/probes.js';
import { isKnown, rectInSight } from '../game/sight.js';
import { pathLength, pointAlong } from '../game/route.js';
import { livingAt, SPREAD, stepMs } from '../game/flight.js';
import { deltaY, worldToBase, wrapY } from '../game/ring.js';
import { lodesOf } from '../game/lodes.js';
import { roadTiles } from '../game/roads.js';
import { raiderPoint, replayAt, replayElapsed } from '../render/effects/raids.js';
import { towerSpot } from '../game/towers.js';
import { OUTPOST_SIZE } from '../game/balance.js';
import { clampCamera, fitCamera, homeCamera, pan, screenToWorld, settle, worldToScreen, zoomAt } from '../render/camera.js';
import { drawWorld, HANDLE, SITE_KINDS } from '../render/drawWorld.js';
import { FACTIONS } from '../render/figures/sprites.js';
import { AI_FIGURES, FigureLayer } from './FigureLayer.jsx';
import { MoverLayer } from './MoverLayer.jsx';
import { PixelIcon } from './PixelIcon.jsx';
import { aiSite } from './SiteSheet.jsx';

const DRAG = 8; // px, ab hier ist es ein Wischen
const HIT = 20; // halbe Trefferfläche eines Symbols
const BUILD_TILE = 24; // darunter zoomt ein Tipp aufs Baufeld erst heran
const ZOOM_STEP = 1.5;
const FRICTION = 0.004; // Nachlauf: Anteil je ms
const DRIFT_FRAME = 250; // ms je Bild, solange Nebel im Bild treibt

/** Liegt im Bildausschnitt (oder knapp daneben) Unerforschtes? */
function fogInView({ view, world, state }, camera) {
  const halfW = view.width / camera.tile / 2;
  const halfH = view.height / camera.tile / 2;
  for (let y = camera.y - halfH; ; y += 4) {
    for (let x = camera.x - halfW; ; x += 4) {
      const [at, down] = [Math.min(camera.x + halfW, x), Math.min(camera.y + halfH, y)];
      if (at >= 0 && at < world.w && !isKnown(state, world, at, down)) return true;
      if (x >= camera.x + halfW) break;
    }
    if (y >= camera.y + halfH) return false;
  }
}

/** Was vor einer Sonde noch liegt. */
function course(probe, now) {
  const done = (now - probe.start) / stepMs(probe);
  if (done < 0 || done >= pathLength(probe.points)) return [];
  let passed = 0;
  let i = 1;
  while (i < probe.points.length && passed + pathLength(probe.points.slice(i - 1, i + 1)) <= done) {
    passed += pathLength(probe.points.slice(i - 1, i + 1));
    i++;
  }
  return [pointAlong(probe.points, done), ...probe.points.slice(i)];
}

/**
 * Die Weltkarte. Die Kamera liegt in einem ref (mapRef), gezeichnet wird nur bei Änderungen.
 * mapRef gehört der App, damit die Ansicht beim Wechsel der Tabs erhalten bleibt.
 */
export function WorldMap({ mapRef, seed, world, homes, home, base, now, selected, onTile, onSite, onGround, onProbe, showFps, devMode, state, figures, stalled, extras, ghost, focus, onGhost, lines, fit, plan, onRoutePoint, onRouteDrag, danger, follow, onUnfollow, allSight, road, onRoadInsert, onRoadRemove, onLode, onRoad, founding, onFounding, towerGhost, ranges, hits, onTower, defence, replay }) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const fpsRef = useRef(null);
  const frameRef = useRef(0);
  const inertiaRef = useRef(null);
  const freeRef = useRef(null); // Rückblick, dem die Karte nicht mehr folgt, weil man sie verschoben hat
  const sceneRef = useRef(null);
  const [view, setView] = useState(null);
  const layers = useRef(new Map()); // Figuren-Ebenen je Heimatplatz
  const accent = FACTIONS[figures.faction].accent;
  const movers = useRef(null);
  const courses = state.probes.map((probe) => course(probe, now));
  sceneRef.current = { world, homes, home, base, selected, stalled, extras, ghost, now, view, accent, look: figures.faction, onGhost, state, lines, courses, plan, road, danger, follow, onUnfollow, onRouteDrag, allSight, onRoadInsert, onRoadRemove, founding, onFounding, towerGhost, ranges, hits, replay };

  const drawRef = useRef(null);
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
    // Bei "Bewegung reduzieren" steht der Nebel.
    const time = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : performance.now();
    if (drawWorld(ctx, { ...scene, camera: map.camera, ratio, time })) frameRef.current = requestAnimationFrame(() => drawRef.current());
    for (const layer of layers.current.values()) layer.place();
    movers.current?.place();
  }, [mapRef]);

  drawRef.current = draw;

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

  // Mitfliegen hält die Karte auf der Sonde, beim Rückblick auf den Streunern.
  const track = useCallback(() => {
    const { follow: id, state: game, view: size, world: ring, replay: shown } = sceneRef.current;
    const { camera } = mapRef.current;
    if (!size || !camera) return;
    if (shown) {
      if (shown.id === freeRef.current) return;
      // Nah genug, dass man Treffer und Schäden erkennt.
      const { x, y } = raiderPoint(replayAt(game, shown.entry, replayElapsed(game, shown, Date.now())));
      move(clampCamera({ x, y, tile: Math.max(camera.tile, BUILD_TILE) }, size, ring));
      return;
    }
    const probe = game.probes.find((p) => p.id === id);
    if (!probe) return;
    const at = probeAt(probe, Date.now());
    move(clampCamera({ ...camera, x: at.x, y: at.y }, size, ring));
  }, [mapRef, move]);
  useEffect(() => track(), [follow, replay, track]);

  // Ein Drohnenpaar passt nur mit etwas Abstand ganz ins Bild.
  useEffect(() => {
    const { state: game, view: size, world: ring } = sceneRef.current;
    const { camera } = mapRef.current;
    const probe = game.probes.find((p) => p.id === follow);
    if (!size || !camera || !probe || probe.hits.length < 2) return;
    move(clampCamera({ ...camera, tile: Math.min(camera.tile, size.width / (SPREAD + 3)) }, size, ring));
  }, [follow, mapRef, move]);

  // Im Sekundentakt, weil in den KI-Basen immer gebaut wird.
  useEffect(() => redraw(), [base.buildings, selected, stalled, ghost, now, accent, state.known, state.probes, state.seen, state.found, state.roads, state.paved, state.stations, state.works, state.outposts, state.roadTowers, state.cuts, state.wear, state.supply, state.clearing, state.faction, founding, towerGhost, ranges, hits, lines, plan, road, danger, allSight, figures.plainGround, figures.plainBuildings, figures.lightOff, redraw]);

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
    const known = (s) => isKnown(state, world, s.x + 1, s.y + 1);
    window.__karte = {
      camera: () => ({ ...mapRef.current.camera }),
      screenOf: (x, y) => at(home.origin.x + x + 0.5, home.origin.y + y + 0.5),
      sites: () =>
        world.sites
          .filter((s) => SITE_KINDS.includes(s.kind) && known(s))
          .map((s) => ({ kind: s.kind, ...at(s.x + 1, s.y + 1) })),
      known: (x, y) => isKnown(state, world, x, y),
      // Wo man die Bosse gerade sieht oder zuletzt sah.
      bosses: () => bossesOf(world).map((boss) => bossSighting(state, world, boss, Date.now(), allSight)).filter(Boolean).map((b) => ({ live: b.live, resting: b.resting, x: b.x, y: b.y, screen: at(b.x, b.y) })),
      // Stellt die Mitte einer Straße in die Bildmitte.
      toRoad: (tile) => {
        const tiles = roadTiles(world, state.roads);
        const i = tiles[tiles.length >> 1];
        const [x, y] = [(i % world.w) + 0.5, Math.floor(i / world.w) + 0.5];
        move(clampCamera({ x, y, tile }, view, world));
        return at(x, y);
      },
      screenOfWorld: (x, y) => at(x, y),
      // Stellt die Stelle (dx, dy) neben dem Baufeld in die Bildmitte und gibt sie zurück.
      beside: (dx, dy, tile) => {
        const [x, y] = [home.origin.x + base.w / 2 + dx, home.origin.y + base.h / 2 + dy];
        move(clampCamera({ x, y, tile }, view, world));
        return { x, y, screen: at(x, y) };
      },
      probeOnScreen: (id) => {
        const probe = state.probes.find((p) => p.id === id);
        const p = probe && probeAt(probe, Date.now());
        return p && at(p.x, p.y);
      },
      // Stellt eine Stelle der Welt in die Bildmitte und gibt sie am Bildschirm zurück.
      show: (x, y) => {
        move(clampCamera({ x, y, tile: BUILD_TILE }, view, world));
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
  }, [devMode, view, world, homes, home, base, state, mapRef, move]);

  /** Zur Basis; steht man schon dort, der Reihe nach zu den Außenposten. */
  const goHome = () => {
    stopInertia();
    const centres = [
      { x: home.origin.x + base.w / 2, y: home.origin.y + base.h / 2 },
      ...state.outposts.map((o) => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 })),
    ];
    const { camera } = mapRef.current;
    // Am Rand der Welt hält die Karte vor der Mitte an.
    const stops = centres.map((c) => clampCamera({ ...c, tile: camera.tile }, view, world));
    const here = stops.findIndex((c) => Math.abs(c.x - camera.x) < 1 && Math.abs(deltaY(world, camera.y, c.y)) < 1);
    const next = (here + 1) % centres.length;
    if (!next) move(homeCamera(home.origin, base, view, world));
    else move(clampCamera({ ...centres[next], tile: BUILD_TILE }, view, world));
  };
  const zoom = (factor, px = view.width / 2, py = view.height / 2) => {
    stopInertia();
    const next = zoomAt(mapRef.current.camera, view, world, factor, px, py);
    move(settle(next, view, world, window.devicePixelRatio || 1));
  };

  function tap(px, py) {
    const camera = mapRef.current.camera;
    const point = screenToWorld(camera, view, world, px, py);
    const onMap = point.x >= 0 && point.x < world.w;
    if (founding || towerGhost) {
      if (onMap) onFounding(point);
      return;
    }
    if (plan) {
      if (onMap) onRoutePoint(point);
      return;
    }
    const near = (x, y) => {
      const at = worldToScreen(camera, view, world, x, y);
      return Math.hypot(at.x - px, at.y - py);
    };
    // Sonden zuerst, sie fliegen auch über dem Baufeld.
    const probe = state.probes.find((p) => {
      const now = Date.now();
      return [probeAt(p, now), ...livingAt(p, now)].some((at) => near(at.x, at.y) <= HIT);
    });
    // Erst nach diesem Ereignis öffnen, sonst schließt "closedby" das neue Sheet gleich wieder.
    if (probe) {
      setTimeout(() => onProbe(probe.id));
      return;
    }
    const tile = worldToBase(home.origin, base, world, Math.floor(point.x), Math.floor(point.y));
    if (tile) {
      if (camera.tile < BUILD_TILE) zoom(BUILD_TILE / camera.tile, px, py);
      else setTimeout(() => onTile(tile));
      return;
    }
    for (const outpost of state.outposts) {
      const at = worldToBase(outpost, outpost, world, Math.floor(point.x), Math.floor(point.y));
      if (!at) continue;
      if (camera.tile < BUILD_TILE) zoom(BUILD_TILE / camera.tile, px, py);
      else setTimeout(() => onTile({ ...at, place: outpost.id }));
      return;
    }
    // Dann eine fremde Basis, das nächste Symbol in Reichweite und zuletzt freies oder dunkles Land.
    const other = homes.findIndex(
      (h) => !h.own && state.seen[h.index] !== undefined && worldToBase(h.origin, base, world, Math.floor(point.x), Math.floor(point.y)),
    );
    if (other >= 0) {
      setTimeout(() => onSite(aiSite(homes[other], base, world)));
      return;
    }
    // Straßentürme sind klein: auf der Kachel oder bis zur halben Trefferfläche daneben.
    const towers = [
      ...state.roadTowers.map((t) => ({ id: { tower: t.id }, ...towerSpot(state, t) })),
      ...state.works.filter((w) => w.kind === 'tower').map((w) => ({ id: { work: w.id }, x: w.x - 0.5, y: w.y - 0.5 })),
    ];
    const tower = towers.find((t) => near(t.x + 0.5, t.y + 0.5) <= Math.max(HIT / 2, camera.tile * 0.7));
    if (tower) {
      setTimeout(() => onTower(tower.id));
      return;
    }
    // Fundstellen und Stationen: auf den 3 × 3 Kacheln oder knapp daneben.
    const lodes = lodesOf(world, state.seed).filter((l) => l.key in state.found);
    const on = lodes.find((l) => point.x >= l.x && point.x < l.x + 3 && Math.abs(deltaY(world, point.y, l.y + 1.5)) < 1.5);
    if (on) {
      setTimeout(() => onLode(on.key));
      return;
    }
    let best = null;
    let bestDistance = HIT;
    for (const site of world.sites) {
      if (!SITE_KINDS.includes(site.kind) || !isKnown(state, world, site.x + 1, site.y + 1)) continue;
      const distance = near(site.x + 1, site.y + 1);
      if (distance <= bestDistance) {
        best = { kind: site.kind === 'boss' ? 'lair' : site.kind, key: site.key, x: site.x + 1, y: site.y + 1 };
        bestDistance = distance;
      }
    }
    // Der Boss selbst geht vor allem, worauf er gerade steht.
    for (const boss of bossesOf(world)) {
      const seen = bossSighting(state, world, boss, Date.now(), allSight);
      if (seen && near(seen.x, seen.y) <= Math.max(HIT, camera.tile * 1.4)) {
        setTimeout(() => onSite({ kind: 'boss', key: boss.key, x: seen.x, y: seen.y }));
        return;
      }
    }
    // Knapp daneben zählt die Fundstelle nur, wenn kein Ziel näher liegt.
    const lode = lodes.find((l) => near(l.x + 1.5, l.y + 1.5) <= bestDistance);
    if (lode) {
      setTimeout(() => onLode(lode.key));
      return;
    }
    const tileIndex = wrapY(world, Math.floor(point.y)) * world.w + Math.floor(point.x);
    if (best) setTimeout(() => onSite(best));
    else if (onMap && roadTiles(world, state.roads).includes(tileIndex)) setTimeout(() => onRoad({ x: point.x, y: point.y }));
    else if (onMap) setTimeout(() => onGround(point));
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
      const { view: size, world: ring, home: own, base: field, ghost: outline, state: game } = sceneRef.current;
      const at = screenToWorld(mapRef.current.camera, size, ring, p.x, p.y);
      // Beim Platzieren im Außenposten zählt dessen Feld.
      const post = outline?.place ? game.outposts.find((o) => o.id === outline.place) : null;
      const tile = worldToBase(post ?? own.origin, post ?? field, ring, Math.floor(at.x), Math.floor(at.y));
      return tile && post ? { ...tile, place: post.id } : tile;
    };
    /** Liegt der Punkt auf dem Umriss? Dann wird er gezogen statt der Karte. */
    const onOutline = (p) => {
      const outline = sceneRef.current.ghost;
      const tile = outline && baseTile(p);
      return Boolean(tile) && outline.cells.some((c) => c.x === tile.x && c.y === tile.y);
    };

    /** Liegt der Punkt auf dem Umriss eines neuen Außenpostens oder Straßenturms? */
    const onFoundingGhost = (p) => {
      const { founding: ghost, towerGhost: tower, view: size, world: ring } = sceneRef.current;
      if (tower) {
        const at = worldToScreen(mapRef.current.camera, size, ring, tower.x + 0.5, tower.y + 0.5);
        return Math.hypot(at.x - p.x, at.y - p.y) <= Math.max(HIT, mapRef.current.camera.tile);
      }
      if (!ghost) return false;
      const at = screenToWorld(mapRef.current.camera, size, ring, p.x, p.y);
      const side = { w: OUTPOST_SIZE, h: OUTPOST_SIZE };
      return worldToBase(ghost, side, ring, Math.floor(at.x), Math.floor(at.y)) !== null;
    };

    /** Nummer des Wegpunkts unter einem Punkt, sonst -1. */
    const handleAt = (p) => {
      const { plan: points, view: size, world: ring } = sceneRef.current;
      if (!points) return -1;
      for (let i = points.length - 1; i > 0; i--) {
        const at = worldToScreen(mapRef.current.camera, size, ring, points[i].x, points[i].y);
        if (Math.hypot(at.x - p.x, at.y - p.y) <= Math.max(HIT, HANDLE)) return i - 1;
      }
      return -1;
    };

    /** Liegt der Punkt auf (oder knapp neben) der geplanten Straße? Dann wird sie verbogen. */
    const onPlanned = (p) => {
      const { road: tiles, view: size, world: ring } = sceneRef.current;
      if (!tiles) return false;
      const camera = mapRef.current.camera;
      const reach = Math.max(HIT, camera.tile * 0.7);
      return tiles.some((i) => {
        const at = worldToScreen(camera, size, ring, (i % ring.w) + 0.5, Math.floor(i / ring.w) + 0.5);
        return Math.hypot(at.x - p.x, at.y - p.y) <= reach;
      });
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
        gesture = { start: point, tap: !moving, drag: false, ghost: onOutline(point), found: onFoundingGhost(point), handle: handleAt(point), bend: onPlanned(point), samples: [{ ...point, t: e.timeStamp }] };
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
      if (gesture.found) {
        if (!gesture.drag && Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) < DRAG) return;
        gesture.drag = true;
        gesture.tap = false;
        sceneRef.current.onFounding(screenToWorld(mapRef.current.camera, size, ring, point.x, point.y));
        return;
      }
      if (gesture.handle < 0 && gesture.bend && !gesture.drag) {
        if (Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) < DRAG) return;
        // An der Straße gefasst: neuer Punkt, der dem Finger folgt.
        const from = screenToWorld(mapRef.current.camera, size, ring, gesture.start.x, gesture.start.y);
        gesture.handle = sceneRef.current.onRoadInsert(from);
        if (gesture.handle < 0) gesture.bend = false;
      }
      if (gesture.handle >= 0) {
        if (!gesture.drag && !gesture.bend && Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) < DRAG) return;
        gesture.drag = true;
        gesture.tap = false;
        const at = screenToWorld(mapRef.current.camera, size, ring, point.x, point.y);
        sceneRef.current.onRouteDrag(gesture.handle, at);
        return;
      }
      if (!gesture.drag) {
        if (Math.hypot(point.x - gesture.start.x, point.y - gesture.start.y) < DRAG) return;
        gesture.drag = true;
        gesture.tap = false;
        sceneRef.current.onUnfollow();
        freeRef.current = sceneRef.current.replay?.id;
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
      if (e.type === 'pointercancel' || ((done.ghost || done.found || done.handle >= 0) && done.drag)) return;
      if (done.tap && done.handle >= 0 && sceneRef.current.road) sceneRef.current.onRoadRemove(done.handle);
      else if (done.tap) {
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
          // Figuren sieht man nur, was in Sicht ist.
          .filter((plot) => plot.own || allSight || rectInSight(state, world, { ...plot.origin, w: base.w, h: base.h }, now))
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
      {view && (
        <MoverLayer
          ref={movers}
          mapRef={mapRef}
          view={view}
          world={world}
          state={state}
          now={now}
          allSight={allSight}
          faction={figures.faction}
          replay={replay}
          onFrame={track}
        />
      )}
      {showFps && <output ref={fpsRef} className="fps" />}
      <div className="map-buttons">
        {defence}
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
