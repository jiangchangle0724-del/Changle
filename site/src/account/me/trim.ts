/** A see-through picture without the empty space round it. */
export function trimmed(src: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h } = src;
  const d = src.getContext("2d")!.getImageData(0, 0, w, h).data;
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2)
      if (d[(y * w + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 <= x0 || y1 <= y0) return src;
  const c = document.createElement("canvas");
  c.width = Math.min(w, x1 - x0 + 8);
  c.height = Math.min(h, y1 - y0 + 6);
  c.getContext("2d")!.drawImage(src, -Math.max(0, x0 - 3), -Math.max(0, y0 - 3));
  return c;
}
