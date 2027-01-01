type Box = readonly [x: number, y: number, width: number, height: number];
type Draws = { drawImage(picture: ImageBitmap, x: number, y: number, w: number, h: number, left: number, top: number, width: number, height: number): void };

/**
 * A part of a picture drawn on a canvas: what of it the picture has. Safari draws nothing at all where the part goes past
 * the picture's edge, be it by half a dot (seen in WebKit on 31 December 2026: a photograph made smaller, whose height did
 * not come out even, was read as an empty sheet).
 */
export function drawPart(draw: Draws, picture: ImageBitmap, [x, y, w, h]: Box, [left, top, width, height]: Box): void {
  const [from, down] = [Math.max(0, x), Math.max(0, y)], [wide, tall] = [Math.min(picture.width, x + w) - from, Math.min(picture.height, y + h) - down], [across, along] = [width / w, height / h];
  if (wide > 0 && tall > 0) draw.drawImage(picture, from, down, wide, tall, left + (from - x) * across, top + (down - y) * along, wide * across, tall * along);
}
