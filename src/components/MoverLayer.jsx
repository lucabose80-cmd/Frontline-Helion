import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { drawMovers } from '../render/movers.js';

const FRAME = 100; // ms je Bild

/**
 * Durchsichtiges Canvas über der Karte für alles, was sich draußen bewegt. Die Karte ruft
 * ref.place() bei jeder Kamerabewegung auf; onFrame läuft vor jedem eigenen Bild (Mitfliegen).
 */
export const MoverLayer = forwardRef(function MoverLayer({ mapRef, view, world, state, now, allSight, faction, replay, onFrame }, ref) {
  const canvasRef = useRef(null);
  const live = useRef({ frame: 0 });
  const props = useRef(null);
  props.current = { view, world, state, now, allSight, faction, replay, onFrame };

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const { view: size, ...scene } = props.current;
    const { camera } = mapRef.current;
    if (!canvas || !size || !camera) return;
    const ratio = window.devicePixelRatio || 1;
    const [width, height] = [Math.round(size.width * ratio), Math.round(size.height * ratio)];
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Zwischen den Sekunden läuft die Uhr weiter, damit nichts ruckt.
    const time = Math.min(Date.now(), scene.now + 1000);
    drawMovers(ctx, { ...scene, now: time, camera, view: size }, live.current.frame);
  }, [mapRef]);

  useImperativeHandle(ref, () => ({ place: paint }), [paint]);
  useEffect(() => paint(), [view, world, state, now, allSight, faction, replay, paint]);

  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timer = setInterval(() => {
      if (still.matches || document.hidden || document.querySelector('dialog[open]')) return;
      live.current.frame++;
      props.current.onFrame();
      paint();
    }, FRAME);
    return () => clearInterval(timer);
  }, [paint]);

  return <canvas ref={canvasRef} className="board__movers" data-testid="movers" aria-hidden="true" />;
});
