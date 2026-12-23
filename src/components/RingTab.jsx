import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { deltaY } from '../game/ring.js';
import { drawRing, ringGeometry, ringPick } from '../render/drawRing.js';

const JUMP_TILE = 12;

export function RingTab({ world, homes, home, base, outposts, onJump }) {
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

  useEffect(() => {
    if (!view?.width) return;
    const ratio = window.devicePixelRatio || 1;
    const canvas = canvasRef.current;
    canvas.width = Math.round(view.width * ratio);
    canvas.height = Math.round(view.height * ratio);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawRing(ctx, { world, homes, base, view, outposts, geometry: ringGeometry(view, world, focus) });
  }, [view, world, homes, focus, base.w, base.h, outposts]);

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
      <p className="map__hint muted">Tippe auf den Ring, um dorthin zu springen. K ist deine Basis, Quadrate sind deine Bauwerke draußen.</p>
    </section>
  );
}
