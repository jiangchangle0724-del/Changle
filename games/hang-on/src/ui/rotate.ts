/**
 * 手机锁着竖屏也能玩（3.0）：很多人平时就锁着竖屏，微信里打开更是转不过来，以前只有一页「把手机横过来」，玩不了。
 * 现在开局时屏幕还是竖着的，就把整块画面转 90 度，人把手机横过来拿就行；系统自己能转的，转过来以后这边就不用转了。
 *
 * 玩过一局以后就一直转着（结算、回大厅、下一关，手机都还横在手里），大厅右上角有个键可以转回竖着的。
 */
import { tr } from '../i18n';
import { h } from './dom';
import { icon } from './icons';

export interface Rotation {
  /** 开局了（玩到一半回来的也是）：屏幕竖着的话从现在起转过来，提示一下怎么拿。 */
  play(): void;
  /** 现在转着没有。 */
  readonly on: boolean;
  /** 转过去、转回来（大厅的键）。 */
  toggle(): void;
}

/** 屏幕竖着、是小的触屏（平板、电脑不转）。 */
const upright = (): boolean => matchMedia('(orientation: portrait)').matches && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;

export function mountRotation(frame: HTMLElement, changed: () => void): Rotation {
  let want = false;
  const apply = (): void => {
    const on = want && upright();
    if (document.body.classList.contains('rot') === on) return;
    document.body.classList.toggle('rot', on);
    changed();
  };
  matchMedia('(orientation: portrait)').addEventListener('change', apply);
  // 切出去再回来：手机在外面转过，或者回来的那一下系统把方向报错了，上面那一声不一定有。回来、窗口变大变小都再看一眼
  // （12-26 Steve：主持人出去了一下再回来，摇杆和手套叠成一团）
  for (const type of ['resize', 'orientationchange', 'pageshow', 'focus'] as const) addEventListener(type, apply);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') apply();
  });
  return {
    play() {
      if (!want) {
        want = true;
        apply();
      }
      if (!document.body.classList.contains('rot') || frame.querySelector('.turn-hint')) return;
      const hint = h('div', { class: 'turn-hint' }, icon('phone'), tr('把手机横过来拿', 'Hold your phone sideways'));
      frame.append(hint);
      setTimeout(() => hint.remove(), 2100);
    },
    get on() {
      return document.body.classList.contains('rot');
    },
    toggle() {
      want = !document.body.classList.contains('rot');
      apply();
    },
  };
}
