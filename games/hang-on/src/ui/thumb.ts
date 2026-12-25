/**
 * 手指底下那一套键（3.0）：摇杆、左右两只手套、道具、召唤。造元素、跟着局面换样子；手指按没按归 src/pad/controls.ts。
 * 房主那部手机从物理里知道两只手的状态，别的手机从快照、电视局的手柄从小包里知道，都拼成同一个 ThumbState 给 set()。
 */
import type { ItemId } from '../items';
import { itemName } from '../item-text';
import { onLang, tr } from '../i18n';
import type { Fingers } from '../lessons';
import { CFG } from '../physics/config';
import type { Pt } from '../physics/level';
import type { PlayerView } from '../render/view';
import { h, buzz } from './dom';
import { glove, itemArt, rescue } from './glyphs';

export interface HandState {
  /** 抓着东西。 */
  hold: boolean;
  /** 空着手，前面有能抓的。 */
  can: boolean;
  /** 这只手还剩几成力气（0 到 1）；这一局手不会酸就不写。 */
  power?: number;
}
export interface ThumbState {
  hands: [HandState, HandState];
  /** 菜单刚关上，正替他抓着的手（pad/keep.ts）：手套上一圈闪，快把拇指放回来。 */
  keep?: readonly boolean[];
  /** 道具（这个玩法有才写）：哪一样、冷却好了几成、正在起作用、现在能不能按。 */
  item?: { id: ItemId; ready: number; on: boolean; can: boolean };
  /** 有队友摔下去了，能召唤。 */
  summon: boolean;
}

export interface Thumb {
  set(s: ThumbState): void;
  /** 陪练在做给你看（12-24，src/host/lesson.ts）：他的两根拇指画在这套键上，推到哪儿、按着哪只；null 收掉。 */
  demo(f: Fingers | null): void;
}

/**
 * 两只手现在怎么样：抓着没有、前面有没有能抓的（主机的物理在 `sim.leads`，别的手机跟着快照来）、还剩几成力气。
 * slips：坐不住，一次最多抓 lastGripMax 秒；冰溜子自己带 max。
 */
export function handStates(p: PlayerView, leads: readonly (Pt | null)[] | undefined, slips: boolean): [HandState, HandState] {
  // 摇杆没推的时候脚下的地永远够得着，圈一直亮着没有意思
  const aimed = Math.hypot(p.aim.x, p.aim.y) > 0.15;
  const one = (k: 0 | 1): HandState => {
    const grip = p.arms[k].grip;
    const max = grip ? Math.min(slips ? CFG.lastGripMax : Infinity, grip.max ?? Infinity) : Infinity;
    const power = Math.min(p.stamina ?? 1, grip && Number.isFinite(max) ? Math.max(0, 1 - grip.t / max) : 1);
    return { hold: !!grip, can: !grip && !p.dead && aimed && !!leads?.[k], ...(power < 0.98 ? { power } : {}) };
  };
  return [one(0), one(1)];
}

/** 在 root 里放一套键（.zones），已经有就用现成的。要在 bindControls 之前调。 */
export function mountThumb(root: HTMLElement): Thumb {
  const hand = (side: 'l' | 'r'): HTMLButtonElement => {
    const b = h('button', { class: side === 'l' ? 'grab' : 'grab r' }, h('i', { class: 'halo' }), h('i', { class: 'tire' }), glove(side, false), glove(side, true), h('span', { class: 'side' }), h('i', { class: 'cue' }));
    return b;
  };
  const keys = [hand('l'), hand('r')] as const;
  const item = h('button', { class: 'itembtn', hidden: true });
  const summon = h('button', { class: 'summon', hidden: true, id: root.id === 'touch' ? 'touchSummon' : 'summonBtn' }, rescue(), h('span', { class: 'txt' }));
  const arrows = h('div', { class: 'arrows' }, h('i'), h('i'), h('i'), h('i'));
  const push = h('i', { class: 'cue' });
  const zones = h('div', { class: 'zones' }, h('div', { class: 'stickzone' }), h('div', { class: 'stick' }, arrows, h('div', { class: 'knob' }), push), h('div', { class: 'grabs' }, summon, item, ...keys));
  root.prepend(zones);
  let shownItem: ItemId | null = null;
  const words = (): void => {
    keys[0].setAttribute('aria-label', tr('左手：按住就抓', 'Left hand: hold to grab'));
    keys[1].setAttribute('aria-label', tr('右手：按住就抓', 'Right hand: hold to grab'));
    (keys[0].querySelector('.side') as HTMLElement).textContent = tr('左', 'L');
    (keys[1].querySelector('.side') as HTMLElement).textContent = tr('右', 'R');
    (summon.querySelector('.txt') as HTMLElement).textContent = tr('拉他', 'Help');
    summon.setAttribute('aria-label', tr('召唤：把摔下去的队友拉回来', 'Summon: pull a fallen friend back'));
    if (shownItem) item.setAttribute('aria-label', tr(`用道具：${itemName(shownItem)}`, `Use item: ${itemName(shownItem)}`));
  };
  words();
  onLang(words);
  const was: [boolean, boolean] = [false, false];
  return {
    demo(f) {
      zones.classList.toggle('demo', !!f);
      keys[0].classList.toggle('tap', !!f?.l);
      keys[1].classList.toggle('tap', !!f?.r);
      const far = f ? Math.hypot(f.ax, f.ay) : 0;
      push.classList.toggle('on', far > 0.15);
      if (f) {
        push.style.setProperty('--ax', (far > 1 ? f.ax / far : f.ax).toFixed(2));
        push.style.setProperty('--ay', (far > 1 ? f.ay / far : f.ay).toFixed(2));
      }
    },
    set(s) {
      s.hands.forEach((hs, k) => {
        const el = keys[k as 0 | 1];
        el.classList.toggle('hold', hs.hold);
        el.classList.toggle('can', hs.can && !hs.hold);
        el.classList.toggle('keep', hs.hold && !!s.keep?.[k]);
        const tiring = hs.power !== undefined && hs.power < 0.98;
        el.classList.toggle('tiring', tiring);
        el.classList.toggle('spent', tiring && hs.hold && (hs.power ?? 1) < 0.25);
        if (tiring) {
          el.style.setProperty('--t', (hs.power ?? 1).toFixed(2));
          el.style.setProperty('--tc', (hs.power ?? 1) > 0.5 ? '#8bdc8f' : (hs.power ?? 1) > 0.25 ? '#ffd23f' : '#ff5a4f');
        }
        // 抓住的那一下震一下：眼睛在画面上，手指知道抓住了
        if (hs.hold && !was[k as 0 | 1]) buzz(14);
        was[k as 0 | 1] = hs.hold;
      });
      item.hidden = !s.item;
      if (s.item) {
        if (s.item.id !== shownItem) {
          shownItem = s.item.id;
          item.replaceChildren(itemArt(shownItem), h('span', { class: 'fill' }));
          words();
        }
        item.style.setProperty('--ready', String(Math.round(s.item.ready * 100) / 100));
        item.disabled = !s.item.can;
        item.classList.toggle('on', s.item.on);
      }
      summon.hidden = !s.summon;
      summon.disabled = !s.summon;
    },
  };
}
