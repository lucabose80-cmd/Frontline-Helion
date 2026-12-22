import { useEffect, useRef } from 'react';
import { buildingSprite } from '../render/buildingArt.js';

/** Dasselbe Pixelbild wie auf der Karte, für Knöpfe und Sheets. */
export function BuildingIcon({ type, accent }) {
  const ref = useRef(null);
  const sprite = buildingSprite(type, accent);
  useEffect(() => {
    const ctx = ref.current.getContext('2d');
    ctx.clearRect(0, 0, sprite.width, sprite.height);
    ctx.drawImage(sprite, 0, 0);
  }, [sprite]);
  // Kleine Gebäude doppelt so groß, sonst sind sie im Sheet kaum zu erkennen.
  const zoom = sprite.width <= 16 && sprite.height <= 16 ? 2 : 1;
  return (
    <canvas
      ref={ref}
      className="building-icon"
      width={sprite.width}
      height={sprite.height}
      style={{ inlineSize: sprite.width * zoom, blockSize: sprite.height * zoom }}
      aria-hidden="true"
    />
  );
}
