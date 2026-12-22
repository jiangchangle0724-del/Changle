/**
 * 手机上的操作：左边按住拖动是摇杆，右边两只大手套按住就是抓，旁边一个道具键（A9）、一个召唤键。
 * 手柄页和手机局的房主页共用（房主那部手机也要能玩）：在 root 里放一套同样的键，把 pointer 事件接上。
 *
 * 3.0（12-22）重做的手感：
 * - 摇杆跟着拇指走：推过头了，圆心被拖着跟过来，往回一推马上反向，不用先挪回中间；推到七成多就是满的。
 * - 两只手套斜着挨在一起，一根拇指在上面滚：滚到中间两只都按着，滚过去就换手，爬的时候一只都不会空出来。
 * - 手套画出这只手在干什么（show()）：圈亮了 = 前面有能抓的；握拳加白圈 = 抓住了；圈一点点少 = 手快酸了。
 *
 * 触摸的默认动作（双击放大、长按菜单、拖着拖着滚页面）只在摇杆区和键上掐：掐在整个 root 上的话，
 * root 里别的按钮在真手机上就点不动了（touchend 被掐，浏览器不发 click）。
 * 样子在 touch.css：root 带 .touch 是压在画面上的小号（手机局），不带是电视局手柄的大号。
 */
import './touch.css';
import { localDelta, localPoint } from '../ui/frame';

export interface Controls {
  /** 摇杆方向，-1..1。 */
  readonly aim: { x: number; y: number };
  /** 两只手按没按着。 */
  readonly grab: { l: boolean; r: boolean };
  /** 道具键按过没有（读了就清掉）。手指一按下就算，不等抬起来。 */
  takeItem(): boolean;
  /** 召唤键按过没有（读了就清掉）。 */
  takeSummon(): boolean;
  /** 摇杆回中、两只手松开：摇杆和抓键被藏起来（菜单、结算）或者页面切到后台时调。 */
  reset(): void;
}

/** 摇杆圈的半径（量得出圈的大小就照圈的：电视局的手柄圈大一号）；推到七成半就是满的，不到 STICK_DEAD 不算（手指按下去会抖一点）。 */
const STICK_R = 56;
const STICK_FULL = 0.75;
const STICK_DEAD = 4;
/** 手指离手套中心多少个半径以内算按着它；两只都在里面就两只都按着。 */
const KEY_NEAR = 1.3;

/** 手指移出去也还算这个键；手指已经抬起来了（或者是脚本点的）就算了。 */
function capture(el: HTMLElement, id: number): void {
  try {
    el.setPointerCapture?.(id);
  } catch {
    // 没有这根手指
  }
}

type Hand = 'l' | 'r';

export function bindControls(root: HTMLElement): Controls {
  const q = <T extends HTMLElement>(sel: string): T => {
    const el = root.querySelector<T>(sel);
    if (!el) throw new Error(`${sel} missing`);
    return el;
  };
  const zone = q('.stickzone');
  const stick = q('.stick');
  const knob = q('.knob');
  const keys: Record<Hand, HTMLElement> = { l: q('.grab:not(.r)'), r: q('.grab.r') };
  const aim = { x: 0, y: 0 };
  const grab = { l: false, r: false };
  const itemBtn = root.querySelector<HTMLButtonElement>('.itembtn');
  const summonBtn = root.querySelector<HTMLButtonElement>('.summon');

  for (const el of [zone, keys.l, keys.r, itemBtn, summonBtn]) {
    if (!el) continue;
    for (const type of ['touchstart', 'touchend', 'touchmove'] as const) {
      el.addEventListener(type, (e) => e.preventDefault(), { passive: false });
    }
  }
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  // 摇杆：按下的地方就是中心。
  // 12-13 Steve「人完全动不了，摇杆完全卡死，手可以动」：拇指按着摇杆时摇杆区被藏起来（结算、菜单把 .zones、#touch 收掉），
  // 抬手的 pointerup 到不了摇杆区，stickId 一直留着，下一关新按下去全被挡掉，aim 停在最后的方向，小圆点也冻在那。
  // 所以：新按下去总是接管；丢了 pointer capture、手指在别处抬起来、藏起来、切到后台，都回中。
  let stickId: number | null = null;
  let R = STICK_R;
  /** 圆心，屏幕上的位置。 */
  const center = { x: 0, y: 0 };
  const place = (): void => {
    const [x, y] = localPoint(center.x, center.y);
    stick.style.left = `${x}px`;
    stick.style.top = `${y}px`;
  };
  const move = (e: PointerEvent): void => {
    let dx = e.clientX - center.x;
    let dy = e.clientY - center.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > R) {
      // 圆心被拖着走
      const pull = 1 - R / d;
      center.x += dx * pull;
      center.y += dy * pull;
      dx *= R / d;
      dy *= R / d;
      place();
    }
    const [lx, ly] = localDelta(dx, dy);
    const len = Math.min(d, R);
    const m = Math.max(0, Math.min(1, (len - STICK_DEAD) / (R * STICK_FULL - STICK_DEAD))) / (len || 1);
    aim.x = lx * m || 0;
    aim.y = ly * m || 0;
    knob.style.transform = `translate(${lx}px, ${ly}px)`;
  };
  const centre = (): void => {
    stickId = null;
    aim.x = 0;
    aim.y = 0;
    stick.classList.remove('on');
    stick.style.left = '';
    stick.style.top = '';
    knob.style.transform = '';
  };
  zone.addEventListener('pointerdown', (e) => {
    stickId = e.pointerId;
    capture(zone, e.pointerId);
    R = stick.offsetWidth ? stick.offsetWidth / 2 - 12 : STICK_R;
    center.x = e.clientX;
    center.y = e.clientY;
    stick.classList.add('on');
    place();
    move(e);
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) move(e);
  });
  const endStick = (e: PointerEvent): void => {
    if (e.pointerId === stickId) centre();
  };
  zone.addEventListener('pointerup', endStick);
  zone.addEventListener('pointercancel', endStick);
  zone.addEventListener('lostpointercapture', endStick);
  // 手指在摇杆区外面抬起来（没抓到 capture 的时候）也算松手
  const win = typeof window === 'undefined' ? undefined : window;
  win?.addEventListener('pointerup', endStick, true);
  win?.addEventListener('pointercancel', endStick, true);

  // 抓键：按住就是抓。每根手指各记各的按着哪几只，两只手的状态是所有手指加起来。
  const fingers = new Map<number, { l: boolean; r: boolean }>();
  const sum = (): void => {
    for (const k of ['l', 'r'] as const) {
      grab[k] = [...fingers.values()].some((f) => f[k]);
      if (grab[k]) keys[k].classList.add('down');
      else keys[k].classList.remove('down');
    }
  };
  /** 手指离两只手套各多少个半径（量不出大小时是 null：测试、还没显示出来）。 */
  const near = (e: PointerEvent): Record<Hand, number> | null => {
    const at = (k: Hand): number => {
      const r = keys[k].getBoundingClientRect();
      return Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) / (r.width / 2);
    };
    const l = at('l');
    const r = at('r');
    return Number.isFinite(l) && Number.isFinite(r) ? { l, r } : null;
  };
  const roll = (e: PointerEvent, first: Hand): void => {
    const n = near(e);
    // 两只都离得远（手指滑出去了）：还算近的那只
    const f = !n ? { l: first === 'l', r: first === 'r' } : { l: n.l <= KEY_NEAR || (n.r > KEY_NEAR && n.l <= n.r), r: n.r <= KEY_NEAR || (n.l > KEY_NEAR && n.r < n.l) };
    fingers.set(e.pointerId, f);
    sum();
  };
  const lift = (e: PointerEvent): void => {
    if (fingers.delete(e.pointerId)) sum();
  };
  for (const k of ['l', 'r'] as const) {
    const el = keys[k];
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      capture(el, e.pointerId);
      roll(e, k);
    });
    el.addEventListener('pointermove', (e) => {
      if (fingers.has(e.pointerId)) roll(e, k);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(type, lift);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  win?.addEventListener('pointerup', lift, true);
  win?.addEventListener('pointercancel', lift, true);

  // 道具、召唤：手指按下去就用（掐了 touchend 浏览器不发 click，所以不靠 click；键盘、读屏点的 click 也算）
  const tapped = { item: false, summon: false };
  const tap = (btn: HTMLButtonElement | null, key: keyof typeof tapped): void => {
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!btn.disabled) tapped[key] = true;
    });
    btn.addEventListener('click', (e) => {
      if (e.detail === 0 && !btn.disabled) tapped[key] = true;
    });
  };
  tap(itemBtn, 'item');
  tap(summonBtn, 'summon');
  const take = (key: keyof typeof tapped): boolean => {
    const t = tapped[key];
    tapped[key] = false;
    return t;
  };

  const reset = (): void => {
    centre();
    fingers.clear();
    sum();
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') reset();
    });
  }
  win?.addEventListener('blur', reset);
  // 摇杆和抓键被收起来：手柄页的菜单（#pad.menuing 把 .zones 藏了）、房主页倒数和玩以外（#touch 带 hidden）
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => {
      if (root.hidden || root.classList.contains('menuing')) reset();
    }).observe(root, { attributes: true, attributeFilter: ['hidden', 'class'] });
  }

  return { aim, grab, takeItem: () => take('item'), takeSummon: () => take('summon'), reset };
}
