/**
 * 画面横着、手机竖着锁死的时候（微信里、很多人平时就锁着竖屏），整块画面转 90 度，手机横过来拿就能玩（3.0）。
 * 转过来以后，手指的位置还是按屏幕报的，要换成画面里的方向和位置；摇杆、镜头避让都从这里换，不自己猜。
 */

/** 现在转着没有（body 上的 rot 类，src/ui/rotate.ts 管）。 */
export const rotated = (): boolean => typeof document !== 'undefined' && !!document.body?.classList.contains('rot');

/** 手机当大屏又竖着拿（src/ui/upright.ts）：整块画面缩到几成、左上角在屏幕的哪儿；平常是 null。 */
let shrunk: { k: number; x: number; y: number } | null = null;
export function shrink(to: typeof shrunk): void {
  shrunk = to;
}

/** 手指挪了多少：屏幕上的 → 画面里的。画面顺时针转了 90 度，它的右边朝着屏幕底下。 */
export function localDelta(dx: number, dy: number): [number, number] {
  if (shrunk) return [dx / shrunk.k, dy / shrunk.k];
  return rotated() ? [dy, -dx] : [dx, dy];
}

/** 屏幕上的一点 → 画面里的一点（转过来的时候，画面的左上角在屏幕的右上角）。 */
export function localPoint(x: number, y: number): [number, number] {
  if (shrunk) return [(x - shrunk.x) / shrunk.k, (y - shrunk.y) / shrunk.k];
  return rotated() ? [y, innerWidth - x] : [x, y];
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 一个元素在画面里的框。 */
export function localBox(el: Element): Box {
  const r = el.getBoundingClientRect();
  if (shrunk) {
    const { k, x, y } = shrunk;
    return { x: (r.left - x) / k, y: (r.top - y) / k, w: r.width / k, h: r.height / k };
  }
  return rotated() ? { x: r.top, y: innerWidth - r.right, w: r.height, h: r.width } : { x: r.left, y: r.top, w: r.width, h: r.height };
}
