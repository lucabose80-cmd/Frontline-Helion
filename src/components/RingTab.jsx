import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { deltaY } from '../game/ring.js';
import { EMBLEM_SIZE, emblemSprite } from '../render/emblem.js';
import { FACTIONS } from '../render/figures/sprites.js';
import { drawRing, ringGeometry, ringMarks, ringPick } from '../render/drawRing.js';

const JUMP_TILE = 12;
const MARK_TILE = 24;
const MARK_HIT = 20; // px um ein Schadenszeichen
const DRIFT_FRAME = 250; // ms je Bild

/** Wappen einer Fraktion für die Legende. */
function Emblem({ look }) {
  const ref = useRef(null);
  useEffect(() => ref.current.getContext('2d').drawImage(emblemSprite(look), 0, 0), [look]);
  return <canvas ref={ref} width={EMBLEM_SIZE} height={EMBLEM_SIZE} aria-hidden="true" />;
}

export function RingTab({ world, homes, home, state, now, allSight, look, onJump }) {
  const { base } = state;
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const [view, setView] = useState(null);
  const focus = home.origin.y + base.h / 2;

  useLayoutEffect(() => {
    const box = boxRef.current;
    const measure = () => setView({ width: box.clientWidth, height: box.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const sceneRef = useRef(null);
  sceneRef.current = { world, homes, base, view, state, now, focus, allSight, look };

  const draw = useCallback(() => {
    const { view: size, world: ring, focus: at, ...scene } = sceneRef.current;
    if (!size?.width) return;
    const ratio = window.devicePixelRatio || 1;
    const canvas = canvasRef.current;
    const [width, height] = [Math.round(size.width * ratio), Math.round(size.height * ratio)];
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Bei "Bewegung reduzieren" steht der Schleier.
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    drawRing(ctx, {
      ...scene,
      world: ring,
      view: size,
      time: still ? 0 : performance.now(),
      geometry: ringGeometry(size, ring, at),
    });
  }, []);

  useEffect(() => draw(), [view, world, homes, focus, base.w, base.h, state.known, state.probes, state.found, state.roads, state.stations, state.outposts, state.roadTowers, state.cuts, state.wear, state.supply, now, allSight, look, draw]);

  // Die Schlieren treiben, solange der Tab sichtbar ist.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => {
      if (!document.hidden && !document.querySelector('dialog[open]')) draw();
    }, DRIFT_FRAME);
    return () => clearInterval(timer);
  }, [draw]);

  function onClick(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const geometry = ringGeometry(view, world, focus);
    // Ein Schadenszeichen führt genau zu seiner Stelle.
    const mark = ringMarks(geometry, world, state).find((m) => Math.abs(m.px - px) <= MARK_HIT && Math.abs(m.py - py) <= MARK_HIT);
    if (mark) {
      onJump({ x: mark.x, y: mark.y, tile: MARK_TILE });
      return;
    }
    const point = ringPick(geometry, world, px, py);
    if (!point) return;
    // Nah an der eigenen Basis: dorthin wie mit "Meine Basis".
    const own =
      Math.abs(deltaY(world, point.y, focus)) < 20 && Math.abs(point.x - (home.origin.x + base.w / 2)) < 20;
    onJump(own ? null : { ...point, tile: JUMP_TILE });
  }

  return (
    <section className="map" aria-labelledby="tab-title">
      <h1 id="tab-title" className="visually-hidden">
        Ring
      </h1>
      <div className="board" ref={boxRef}>
        <canvas
          ref={canvasRef}
          className="board__canvas"
          data-testid="ring-map"
          role="img"
          aria-label="Der ganze Ring mit dem Kern in der Mitte"
          onClick={onClick}
        />
      </div>
      <div className="map__hint map__hint--inside muted">
        <ul className="ring-legend" aria-label="Wappen der Fraktionen">
          {Object.entries(FACTIONS).map(([id, { name }]) => (
            <li key={id}>
              <Emblem look={id} /> {name}
            </li>
          ))}
        </ul>
        <p>Tippe auf den Ring, um dorthin zu springen. Weiß umrandet ist deine Basis, Gedämpftes ist außer Sicht, Dunkles unerforscht.</p>
      </div>
    </section>
  );
}
