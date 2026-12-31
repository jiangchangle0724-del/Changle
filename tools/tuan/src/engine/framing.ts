// 调照片 (T178, src/client/ui/Retouch.tsx): which square of a picture is in the frame. The picture may be turned, a quarter at a
// time; it always fills the frame. Everything is counted in the picture's own dots, once it's turned.

export interface Framing {
  /** quarter turns to the right, 0 to 3 */
  turn: number;
  /** 1: the square is as wide as the picture's shorter side */
  zoom: number;
  /** the middle of the square */
  x: number;
  y: number;
}
/** How a picture is, before it's turned. */
export interface Size {
  width: number;
  height: number;
}

export const ZOOM_MAX = 4;
const between = (n: number, least: number, most: number): number => Math.min(most, Math.max(least, n));

/** The picture's size once it's turned. */
export const turnedSize = ({ width, height }: Size, turn: number): Size => (turn % 2 ? { width: height, height: width } : { width, height });
/** How wide the square is. */
export const sideOf = (size: Size, { zoom }: Pick<Framing, "zoom">): number => Math.min(size.width, size.height) / zoom;
/** The middle of the picture, as large as fits. */
export const middleOf = (size: Size, turn = 0): Framing => {
  const { width, height } = turnedSize(size, turn);
  return { turn, zoom: 1, x: width / 2, y: height / 2 };
};

/** The nearest one that leaves nothing of the frame empty. */
export function settled(size: Size, { turn, zoom, x, y }: Framing): Framing {
  const { width, height } = turnedSize(size, turn);
  const near = between(zoom, 1, ZOOM_MAX);
  const half = sideOf(size, { zoom: near }) / 2;
  return { turn, zoom: near, x: between(x, half, width - half), y: between(y, half, height - half) };
}

/** Pulled past an edge, it gives a little (a third of the way), as a page does. */
export function given(size: Size, asked: Framing): Framing {
  const zoom = asked.zoom < 1 ? 1 - (1 - asked.zoom) / 3 : asked.zoom > ZOOM_MAX ? ZOOM_MAX + (asked.zoom - ZOOM_MAX) / 3 : asked.zoom;
  const there = settled(size, asked);
  return { turn: asked.turn, zoom, x: there.x + (asked.x - there.x) / 3, y: there.y + (asked.y - there.y) / 3 };
}

/** Moved by `dx`, `dy` of the frame's width (a finger to the right brings what's on the left). */
export const moved = (size: Size, from: Framing, dx: number, dy: number): Framing => ({ ...from, x: from.x - dx * sideOf(size, from), y: from.y - dy * sideOf(size, from) });

/** Made so large, what's under a place in the frame (`at`: 0 to 1 across and down) staying under it. */
export function zoomed(size: Size, from: Framing, zoom: number, at: { x: number; y: number } = { x: 0.5, y: 0.5 }): Framing {
  const by = sideOf(size, from) - sideOf(size, { zoom });
  return { ...from, zoom, x: from.x + (at.x - 0.5) * by, y: from.y + (at.y - 0.5) * by };
}

/** A quarter turn to the right, what's in the middle staying there. */
export function turnedOn(size: Size, { turn, zoom, x, y }: Framing): Framing {
  const { height } = turnedSize(size, turn);
  return settled(size, { turn: (turn + 1) % 4, zoom, x: height - y, y: x });
}
