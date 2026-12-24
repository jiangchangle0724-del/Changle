/**
 * 手机局的镜头（3.0，12-22）：房主和收到快照的手机共用；不引物理。
 *
 * 以前把人放进「键左边的那块空地」，关卡开头又贴着左边：人刚好在左手拇指底下，画面也缩得小。现在人放在画面中间偏左一点、
 * 稍微偏下，往摇杆推的方向多看一截；到了关卡两头也不贴边，外面露出一段远景。键压在画面上（半透明），正好盖着自己时淡掉。
 */
import { localBox, type Box } from '../ui/frame';

export type ViewRect = Box;
export interface PhoneLayout {
  controls: { el: HTMLElement; rect: ViewRect }[];
}

/** 人放在画面的哪儿（几成）；左手模式左右对调。 */
export const ANCHOR = { x: 0.46, y: 0.6 } as const;
/** 关卡两头最多往里露多少（画面宽的几成）。 */
export const EDGE = 0.34;
/** 顶上那一条的高度：整个场地都要看得见的时候从它下面开始。 */
const BAR = 54;

export function readPhoneLayout(root: HTMLElement): PhoneLayout | null {
  if (!root.getClientRects().length) return null;
  const controls = [...root.querySelectorAll<HTMLElement>('.grab, .itembtn, .summon')].flatMap((el) => {
    const rect = localBox(el);
    return rect.w && rect.h ? [{ el, rect }] : [];
  });
  return { controls };
}

/** 平常多近：看得见够得着的下一步，人也别小得看不清。场地类的、本来就小的关整个看得见。 */
export function phoneZoom(level: { w: number; h: number; arena?: unknown }, W: number, H: number, z: number): number {
  const whole = Math.min(W / level.w, (H - BAR) / level.h);
  return level.arena || (level.w * z <= W && level.h * z <= H - BAR) ? Math.min(z, whole) : z;
}

/**
 * 镜头中心：世界里的 at 画在屏幕的 anchor 上；关卡这一头最多往屏幕里露 before，那一头 after（都是屏幕像素）。
 * 关卡比屏幕还窄就放中间。
 */
export function phoneAxis(at: number, extent: number, screen: number, anchor: number, z: number, before: number, after: number): number {
  const lo = (screen / 2 - before) / z;
  const hi = extent - (screen / 2 - after) / z;
  const c = at + (screen / 2 - anchor) / z;
  return lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, c));
}

export function overlaps(a: ViewRect, b: ViewRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** 只淡化真正挡住自己身体/胳膊的那个键，命中区和按住状态保持原样。 */
export function fadePhoneControls(layout: PhoneLayout, player: ViewRect | null): void {
  for (const { el, rect } of layout.controls) el.classList.toggle('player-behind', !!player && overlaps(rect, player));
}

/** 队友在画面外面时，屏幕边上点在哪儿：从画面中间往他那边连一条线，碰到边的地方。在画面里返回 null。 */
export function edgeSpot(p: { x: number; y: number }, W: number, H: number, pad: { x: number; top: number; bottom: number }): { x: number; y: number; angle: number } | null {
  if (p.x > -10 && p.x < W + 10 && p.y > -10 && p.y < H + 10) return null;
  const cx = W / 2;
  const cy = H / 2;
  const dx = p.x - cx;
  const dy = p.y - cy;
  const kx = dx ? ((dx > 0 ? W - pad.x : pad.x) - cx) / dx : Infinity;
  const ky = dy ? ((dy > 0 ? H - pad.bottom : pad.top) - cy) / dy : Infinity;
  const k = Math.min(Math.abs(kx), Math.abs(ky), 1);
  return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx) };
}

/**
 * 手套、道具键压着的那一角看不见（12-24，太空站的指路牌子正好在右手手套底下）：边上的牌子落在里面，就顺着边挪出来，
 * 往上、往旁边，哪边近走哪边。尖角照旧指着原来那边。r 是牌子多大。
 */
export function clearOf<T extends { x: number; y: number }>(at: T, keys: readonly ViewRect[], W: number, r = 30): T {
  if (!keys.length) return at;
  const x0 = Math.min(...keys.map((b) => b.x)) - r;
  const x1 = Math.max(...keys.map((b) => b.x + b.w)) + r;
  const y0 = Math.min(...keys.map((b) => b.y)) - r;
  const y1 = Math.max(...keys.map((b) => b.y + b.h)) + r;
  if (at.x <= x0 || at.x >= x1 || at.y <= y0 || at.y >= y1) return at;
  // 键在右边就往左挪，左手模式反过来
  const side = (x0 + x1) / 2 > W / 2 ? x0 : x1;
  return at.y - y0 <= Math.abs(at.x - side) ? { ...at, y: y0 } : { ...at, x: side };
}
