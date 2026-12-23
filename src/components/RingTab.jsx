import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { deltaY } from '../game/ring.js';
import { drawRing, ringGeometry, ringPick } from '../render/drawRing.js';

const JUMP_TILE = 12;
const REVEAL = 1000; // ms, bis ein aufgedeckter Sektor hell ist
const DRIFT_FRAME = 250; // ms je Bild

export function RingTab({ world, homes, home, base, explored, probe, now, onJump }) {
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
  sceneRef.current = { world, homes, base, view, explored, probe, now, focus };
  const reveal = useRef({ known: explored, from: null });

  const draw = useCallback(() => {
    const { view: size, world: ring, focus: at, ...scene } = sceneRef.current;
    if (!size?.width) return;
    const ratio = window.devicePixelRatio || 1;
    const canvas = canvasRef.current;
    const [width, height] = [Math.round(size.width * ratio), Math.round(size.height * ratio)];
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Bei "Bewegung reduzieren" steht der Schleier und löst sich sofort auf.
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { from } = reveal.current;
    const alpha = from ? 1 - (performance.now() - from.since) / REVEAL : 0;
    drawRing(ctx, {
      ...scene,
      world: ring,
      view: size,
      fading: alpha > 0 && !still ? { explored: from.explored, alpha } : null,
      time: still ? 0 : performance.now(),
      geometry: ringGeometry(size, ring, at),
    });
  }, []);

  // Deckt eine Sonde auf, während man zusieht, löst sich der Schleier in etwa einer Sekunde auf.
  useEffect(() => {
    const last = reveal.current;
    if (last.known === explored) return undefined;
    const opened = explored.some((id) => !last.known.includes(id));
    reveal.current = { known: explored, from: opened ? { explored: last.known, since: performance.now() } : null };
    const timer = setInterval(draw, 50);
    const stop = setTimeout(() => clearInterval(timer), REVEAL + 100);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, [explored, draw]);

  useEffect(() => draw(), [view, world, homes, focus, base.w, base.h, explored, probe, now, draw]);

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
    const point = ringPick(ringGeometry(view, world, focus), world, px, py);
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
      <p className="map__hint muted">Tippe auf den Ring, um dorthin zu springen. K ist deine Basis, Dunkles ist noch unerforscht.</p>
    </section>
  );
}
