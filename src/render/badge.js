const LINE = '#0a0e17';

/** Kleines Schild mit Text, z. B. Stufe oder Warnung. */
export function badge(ctx, x, y, text, color) {
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = Math.max(14, ctx.measureText(text).width + 6);
  ctx.fillStyle = LINE;
  ctx.fillRect(x - width / 2 - 1, y - 8, width + 2, 16);
  ctx.fillStyle = color;
  ctx.fillRect(x - width / 2, y - 7, width, 14);
  ctx.fillStyle = LINE;
  ctx.fillText(text, x, y + 0.5);
}
