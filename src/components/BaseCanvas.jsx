import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { drawBase } from '../render/drawBase.js';

const MAX_TILE = 48;
const LOUPE_TILE = 40;
const LOUPE_SIZE = LOUPE_TILE * 3;

function prepare(canvas, width, height) {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}

/** Das Kachelraster. Die Kachelgröße richtet sich nach dem freien Platz. */
export function BaseCanvas({ base, now, selected, onSelect }) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const loupeRef = useRef(null);
  const [tile, setTile] = useState(0);
  const [touch, setTouch] = useState(null); // Kachel unter dem Finger

  useLayoutEffect(() => {
    const box = boxRef.current;
    const measure = () =>
      setTile(Math.min(MAX_TILE, Math.floor(Math.min(box.clientWidth / base.w, box.clientHeight / base.h))));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [base.w, base.h]);

  useEffect(() => {
    if (!tile) return;
    const ctx = prepare(canvasRef.current, tile * base.w, tile * base.h);
    drawBase(ctx, base, tile, { selected: touch ?? selected, now });
  }, [base, tile, selected, touch, now]);

  const showLoupe = touch !== null && tile < LOUPE_TILE;

  useEffect(() => {
    if (!showLoupe) return;
    const ctx = prepare(loupeRef.current, LOUPE_SIZE, LOUPE_SIZE);
    ctx.translate((1 - touch.x) * LOUPE_TILE, (1 - touch.y) * LOUPE_TILE);
    drawBase(ctx, base, LOUPE_TILE, { selected: touch, now });
  }, [base, touch, showLoupe, now]);

  // Ohne das folgt dem Antippen ein "click", der schon im geöffneten Sheet landen kann.
  useEffect(() => {
    const canvas = canvasRef.current;
    const stop = (e) => e.cancelable && e.preventDefault();
    canvas.addEventListener('touchend', stop, { passive: false });
    return () => canvas.removeEventListener('touchend', stop);
  }, []);

  function tileAt(event) {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * base.w);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * base.h);
    return x >= 0 && y >= 0 && x < base.w && y < base.h ? { x, y } : null;
  }

  // Die Lupe steht über dem Finger, am oberen Rand darunter.
  const loupeStyle = showLoupe && {
    left: `clamp(0px, calc(50% + ${(touch.x + 0.5 - base.w / 2) * tile}px - ${LOUPE_SIZE / 2}px), calc(100% - ${LOUPE_SIZE}px))`,
    top: touch.y * tile >= LOUPE_SIZE + 16 ? touch.y * tile - LOUPE_SIZE - 16 : (touch.y + 1) * tile + 32,
  };

  return (
    <div className="board" ref={boxRef}>
      <canvas
        ref={canvasRef}
        className="board__canvas"
        data-testid="base-canvas"
        role="img"
        aria-label={`Kolonie-Raster, ${base.w} mal ${base.h} Kacheln`}
        style={{ width: tile * base.w, height: tile * base.h }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          if (e.pointerType !== 'mouse') setTouch(tileAt(e));
        }}
        onPointerMove={(e) => touch && setTouch(tileAt(e) ?? touch)}
        onPointerUp={(e) => {
          if (e.button !== 0) return;
          const target = tileAt(e);
          setTouch(null);
          // Erst nach diesem Ereignis öffnen, sonst schließt "closedby" das neue Sheet gleich wieder.
          if (target) setTimeout(() => onSelect(target));
        }}
        onPointerCancel={() => setTouch(null)}
      />
      {showLoupe && <canvas ref={loupeRef} className="loupe" style={loupeStyle} aria-hidden="true" />}
    </div>
  );
}
