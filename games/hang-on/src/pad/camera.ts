/** 手机局的可见区：按实际按钮和安全区测量，房主和收到快照的手机共用；不引物理。 */
export interface ViewRect { x: number; y: number; w: number; h: number }
export interface PhoneLayout {
  safe: ViewRect;
  controls: { el: HTMLElement; rect: ViewRect }[];
}

export function readPhoneLayout(root: HTMLElement, W: number, H: number): PhoneLayout | null {
  if (!root.getClientRects().length) return null;
  const grabs = root.querySelector<HTMLElement>('.grabs')?.getBoundingClientRect();
  if (!grabs?.width || !grabs.height) return null;
  const top = (root.querySelector('.bar') ?? document.querySelector('.hud'))?.getBoundingClientRect().bottom ?? 56;
  const controls = [...root.querySelectorAll<HTMLElement>('.grab, .itembtn, .summon')].flatMap((el) => {
    const r = el.getBoundingClientRect();
    return r.width && r.height ? [{ el, rect: { x: r.left, y: r.top, w: r.width, h: r.height } }] : [];
  });
  return {
    safe: { x: 16, y: top + 8, w: Math.max(48, Math.min(W - 32, grabs.left - 32)), h: Math.max(48, H - 54 - top - 8) },
    controls,
  };
}

/** 小关完整放在左侧可见区；大关保留近景，卷屏的整块屏幕由 Stage 的 fit 保证。 */
export function phoneZoom(level: { w: number; h: number; arena?: unknown }, W: number, H: number, safe: ViewRect, z: number): number {
  return level.arena || (level.w * z <= W && level.h * z <= H) ? Math.min(z, safe.w / level.w, safe.h / level.h) : z;
}

/** 将世界的跟随中心映到可见区中心；边界也按可见区算，最右/最下仍能避开按键。 */
export function phoneCameraAxis(at: number, extent: number, screen: number, start: number, size: number, z: number, before: number, after: number): number {
  const half = size / 2 / z;
  const center = extent <= half * 2 ? extent / 2 : Math.max(half - before, Math.min(extent - half + after, at));
  return center + (screen / 2 - start - size / 2) / z;
}

export function overlaps(a: ViewRect, b: ViewRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** 只淡化真正挡住自己身体/胳膊的那个键，命中区和按住状态保持原样。 */
export function fadePhoneControls(layout: PhoneLayout, player: ViewRect | null): void {
  for (const { el, rect } of layout.controls) el.classList.toggle('player-behind', !!player && overlaps(rect, player));
}
