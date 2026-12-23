/**
 * 一根手指还按着（抓着手套、推着摇杆），另一根去点暂停、表情：手机只给头一根手指 click，后来的点了没反应。
 * 吊在半空的人要先松手掉下去，才按得到暂停、发得出表情（12-23 拿两根手指试出来的）。
 * 后来的手指在一个键上按下、又在这个键上抬起来，就替它点一下。自己认手指的键（手套、摇杆、道具）不管：它们掐了默认动作。
 */

/** 抬起来的地方离按下去的多远（px）还算点。 */
const SLOP = 24;
/** 等这么久（毫秒）：万一这个浏览器自己也给了 click，就不用替。 */
const GRACE = 60;

const keyOf = (t: EventTarget | null): HTMLElement | null => (t as Element | null)?.closest?.<HTMLElement>('button, a[href], label, summary') ?? null;

export function secondFinger(root: Document = document): void {
  const down = new Map<number, { el: HTMLElement; x: number; y: number }>();
  root.addEventListener('pointerdown', (e) => {
    if (e.isPrimary || e.pointerType !== 'touch' || e.defaultPrevented) return;
    const el = keyOf(e.target);
    if (el) down.set(e.pointerId, { el, x: e.clientX, y: e.clientY });
  });
  root.addEventListener('pointercancel', (e) => down.delete(e.pointerId), true);
  root.addEventListener(
    'pointerup',
    (e) => {
      const d = down.get(e.pointerId);
      if (!down.delete(e.pointerId) || !d) return;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > SLOP || keyOf(root.elementFromPoint(e.clientX, e.clientY)) !== d.el) return;
      let own = false;
      const saw = (c: MouseEvent): void => {
        if (c.isTrusted && d.el.contains(c.target as Node)) own = true;
      };
      root.addEventListener('click', saw, true);
      setTimeout(() => {
        root.removeEventListener('click', saw, true);
        if (!own && d.el.isConnected) d.el.click();
      }, GRACE);
    },
    true,
  );
}
