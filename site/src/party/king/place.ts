/**
 * Where the window is in the court's picture, in the picture's own pixels. A phone's page and the picture behind it are
 * far apart, so there it's read off the screen; a TV's lie on one stage, which can be shown at any size, or on its side
 * (a phone that only watches, held upright), so there it's read off the stage.
 */
export function placeOf(win: HTMLElement, picture: HTMLElement, tv: boolean) {
  const w = picture.clientWidth;
  const h = picture.clientHeight;
  if (tv) return { w, h, x: win.offsetLeft, y: win.offsetTop, aw: win.offsetWidth, ah: win.offsetHeight };
  const o = picture.getBoundingClientRect();
  const r = win.getBoundingClientRect();
  const k = o.width / (w || o.width) || 1;
  return { w, h, x: (r.left - o.left) / k, y: (r.top - o.top) / k, aw: r.width / k, ah: r.height / k };
}
