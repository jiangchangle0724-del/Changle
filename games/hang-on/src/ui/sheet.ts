/**
 * 弹出来的一张纸（3.0）：暂停、设置、邀请、关卡地图、换装都用它。
 * 不用 <dialog>：它盖在最上层，手机锁着竖屏、画面转了 90 度的时候它不会跟着转。
 *
 * 手机的返回键（安卓）、从左边往回划（iPhone 浏览器）：纸开着就关纸，玩着就暂停，不会一下子离开这一局。
 * 做法是在历史里垫一层：该拦的时候垫着，被按掉了就关一样东西、再垫上。
 */
import { onLang, tr } from '../i18n';
import { h } from './dom';
import { icon } from './icons';

export interface SheetOptions {
  /** 标题（切语言时重画）。 */
  title: () => string;
  /** 抬头里标题右边放的（切换键这种），跟着一起重画。 */
  extra?: () => Node | null;
  /** 里面的东西，切语言时整个重画。 */
  body: (close: () => void) => Node | (Node | null)[];
  /** 纸有多宽（CSS 长度）。 */
  width?: string;
  class?: string;
  onClose?: () => void;
  /** 点外面、按 × 能不能关（暂停这种一定要选一样的写 false）。 */
  dismiss?: boolean;
}
export interface Sheet {
  readonly el: HTMLElement;
  close(): void;
  /** 里面的数变了：整个重画（滚到哪儿留着）。 */
  redraw(): void;
}

const open: Sheet[] = [];
let host: HTMLElement | null = null;
/** 纸放在哪个元素里（整块画面）；不说就放 body 里。 */
export function sheetHost(el: HTMLElement): void {
  host = el;
}
export const sheetOpen = (): boolean => open.length > 0;
export const closeSheets = (): void => {
  while (open.length) open[open.length - 1]?.close();
};

export function openSheet(o: SheetOptions): Sheet {
  const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const head = h('h2', { text: o.title() });
  head.tabIndex = -1;
  const body = h('div', { class: 'body' });
  const extra = h('div', { class: 'extra', hidden: true });
  const x = h('button', { class: 'disc', label: tr('关上', 'Close'), click: () => sheet.close() }, icon('x'));
  if (o.dismiss === false) x.hidden = true;
  const el = h('section', { class: `sheet ${o.class ?? ''}`, role: 'dialog', aria: { modal: 'true' }, ...(o.width ? { style: `--sheet-w:${o.width}` } : {}) }, h('header', {}, head, extra, x), body);
  const wrap = h('div', { class: 'sheet-wrap' }, el);
  let closed = false;
  const draw = (): void => {
    if (closed) return;
    const y = body.scrollTop;
    head.textContent = o.title();
    el.setAttribute('aria-label', o.title());
    x.setAttribute('aria-label', tr('关上', 'Close'));
    const more = o.extra?.();
    extra.hidden = !more;
    extra.replaceChildren(...(more ? [more] : []));
    const inner = o.body(() => sheet.close());
    body.replaceChildren(...(Array.isArray(inner) ? inner.filter((x): x is Node => !!x) : [inner]));
    body.scrollTop = y;
    // 里面没有键、又长得要滚的（成就）：键盘也滚得动
    if (body.querySelector('button, a[href], input')) body.removeAttribute('tabindex');
    else body.tabIndex = 0;
  };
  const sheet: Sheet = {
    el,
    close() {
      if (closed) return;
      closed = true;
      const i = open.indexOf(sheet);
      if (i >= 0) open.splice(i, 1);
      off();
      wrap.remove();
      back?.focus?.({ preventScroll: true });
      o.onClose?.();
    },
    redraw: draw,
  };
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap && o.dismiss !== false) sheet.close();
  });
  const off = onLang(draw);
  open.push(sheet);
  (host ?? document.body).append(wrap);
  draw();
  head.focus({ preventScroll: true });
  arm();
  return sheet;
}

addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const top = open[open.length - 1];
  if (!top) return;
  e.preventDefault();
  top.close();
});

// ---------------------------------------------------------------- 返回键

let armed = false;
let whenBack: (() => boolean) | null = null;
/** 历史里垫一层；已经垫着就不垫第二层。 */
function arm(): void {
  if (armed) return;
  try {
    history.pushState({ hangOn: 1 }, '');
    armed = true;
  } catch {
    // 不给垫就算了
  }
}
/**
 * 没有纸开着时按了返回：fn 处理（玩着就暂停），处理了返回 true；返回 false 就让它走。
 * 要拦的时候（开局）叫一下 guardBack()。
 */
export function onBack(fn: () => boolean): void {
  whenBack = fn;
}
export const guardBack = (): void => arm();
addEventListener('popstate', () => {
  if (!armed) return;
  armed = false;
  const top = open[open.length - 1];
  if (top) {
    top.close();
    arm();
    return;
  }
  if (whenBack?.()) arm();
});
