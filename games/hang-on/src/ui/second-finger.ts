/**
 * 一根手指还按着（抓着手套、推着摇杆），另一根去点暂停、表情：手机只给头一根手指 click，后来的点了没反应。
 * 吊在半空的人要先松手掉下去，才按得到暂停、发得出表情（12-22 拿两根手指试出来的）。
 * 后来的手指在一个键上按下、又在这个键上抬起来，就替它点一下。自己认手指的键（手套、摇杆、道具）不管：它们掐了默认动作。
 * 看 touch 事件，不看 pointer 事件：理由和 pad/controls.ts 一样。
 */

/** 抬起来的地方离按下去的多远（px）还算点。 */
const SLOP = 24;
/** 等这么久（毫秒）：万一这个浏览器自己也给了 click，就不用替；替过以后这么久里它再给的，不算。 */
const GRACE = 60;
const ECHO = 350;

const keyOf = (t: EventTarget | null): HTMLElement | null => (t as Element | null)?.closest?.<HTMLElement>('button, a[href], label, summary') ?? null;

export function secondFinger(root: Document = document): void {
  const down = new Map<number, { el: HTMLElement; x: number; y: number }>();
  /** 刚替谁点过。 */
  let echo: { el: HTMLElement; until: number } | null = null;
  // 冒泡到这儿再看：手套、摇杆、道具这时候已经掐了默认动作
  root.addEventListener(
    'touchstart',
    (e) => {
      if (e.defaultPrevented) return;
      for (const t of Array.from(e.changedTouches)) {
        const el = e.touches.length > 1 ? keyOf(t.target) : null;
        if (el) down.set(t.identifier, { el, x: t.clientX, y: t.clientY });
        else down.delete(t.identifier);
      }
    },
    { passive: true },
  );
  root.addEventListener('touchcancel', (e) => Array.from(e.changedTouches).forEach((t) => down.delete(t.identifier)), { capture: true, passive: true });
  root.addEventListener(
    'touchend',
    (e) => {
      for (const t of Array.from(e.changedTouches)) {
        const d = down.get(t.identifier);
        if (!down.delete(t.identifier) || !d) continue;
        if (Math.hypot(t.clientX - d.x, t.clientY - d.y) > SLOP || keyOf(root.elementFromPoint(t.clientX, t.clientY)) !== d.el) continue;
        let own = false;
        const saw = (c: MouseEvent): void => {
          if (c.isTrusted && d.el.contains(c.target as Node)) own = true;
        };
        root.addEventListener('click', saw, true);
        setTimeout(() => {
          root.removeEventListener('click', saw, true);
          if (own || !d.el.isConnected) return;
          echo = { el: d.el, until: performance.now() + ECHO };
          d.el.click();
        }, GRACE);
      }
    },
    { capture: true, passive: true },
  );
  root.addEventListener(
    'click',
    (c) => {
      if (!c.isTrusted || !echo || performance.now() > echo.until || !echo.el.contains(c.target as Node)) return;
      echo = null;
      c.stopImmediatePropagation();
      c.preventDefault();
    },
    true,
  );
}
