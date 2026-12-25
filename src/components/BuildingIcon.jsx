import { useEffect, useRef } from 'react';
import { buildingSprite } from '../render/buildingArt.js';
import { fine } from '../render/fine.js';
import { buildingStage } from '../render/stages.js';

/** Dasselbe Pixelbild wie auf der Karte, für Knöpfe und Sheets. */
export function BuildingIcon({ type, accent, lvl = 1 }) {
  const ref = useRef(null);
  const sprite = buildingSprite(type, accent, buildingStage(type, lvl));
  const image = fine(sprite);
  useEffect(() => {
    const ctx = ref.current.getContext('2d');
    ctx.clearRect(0, 0, image.width, image.height);
    ctx.drawImage(image, 0, 0);
  }, [image]);
  // Kleine Gebäude doppelt so groß, sonst sind sie im Sheet kaum zu erkennen.
  const zoom = sprite.width <= 16 && sprite.height <= 16 ? 2 : 1;
  return (
    <canvas
      ref={ref}
      className="building-icon"
      width={image.width}
      height={image.height}
      style={{ inlineSize: sprite.width * zoom, blockSize: sprite.height * zoom }}
      aria-hidden="true"
    />
  );
}
