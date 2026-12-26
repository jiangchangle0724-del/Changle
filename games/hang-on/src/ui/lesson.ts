/**
 * 叫陪练（12-24）画在屏幕上的两样：
 * - 卡住了，他从屏幕底下扒着边探出头来问「看我做一遍？」，过几秒话收起来，只剩他的头等着（ask）；
 * - 放的时候屏幕套上一圈框，顶上写着这是陪练在做、放到哪儿了，底下一个「我来」随时收（play）。没有触屏的时候，
 *   他按着哪几个键也画出来；有触屏的，两根拇指画在真的摇杆和手套上（src/ui/thumb.ts 的 demo）。
 */
import './lesson.css';
import { sfx } from '../audio/sfx';
import { COACH_LOOK } from '../guides';
import { onLang, tr } from '../i18n';
import type { Fingers } from '../lessons';
import { GHOST } from './chase';
import { avatar, h } from './dom';
import { icon } from './icons';

/** 他身上的颜色：和带路的那个影子一样，月光那种淡蓝。 */
export const COACH_COLOR = GHOST;
/** 话留几秒，之后只剩一个头。 */
const TALK_S = 8;

export type Ask = 'first' | 'again';

export interface LessonUi {
  /** 底下要不要他探头；每帧给。nudge 变了：话收起来了的再说一遍。 */
  ask(kind: Ask | null, dt: number, nudge?: number): void;
  /** 开始放；slow：放慢着看第二遍。 */
  open(slow: boolean): void;
  /** 每帧：放到几成了、是不是在快进、手底下按着什么。 */
  frame(progress: number, fast: boolean, f: Fingers): void;
  close(): void;
}

export function mountLesson(parent: HTMLElement, o: { keys: boolean; call: () => void; skip: () => void }): LessonUi {
  // ---- 探头问 ----
  const line = h('b');
  const more = h('small');
  const say = h('span', { class: 'say' }, line, more);
  const ask = h('button', { class: 'ask-coach', id: 'askCoach', hidden: true, click: () => (sfx.tick(), o.call()) }, avatar(COACH_LOOK, COACH_COLOR, 96, 'ava', 'peek'), h('i', { class: 'q', text: '?' }), say);

  // ---- 正在放 ----
  const what = h('b');
  const rate = h('span', { class: 'rate', hidden: true });
  const bar = h('i');
  const skip = h('button', { class: 'key sun', id: 'lessonSkip', click: () => (sfx.tick(), o.skip()) }, icon('hand'), h('span'));
  const cap = (k: string, cls = ''): HTMLElement => h('kbd', { class: cls, text: k });
  const caps = { w: cap('W'), a: cap('A'), s: cap('S'), d: cap('D'), q: cap('Q', 'l'), e: cap('E', 'r') };
  const el = h(
    'div',
    { class: `lesson${o.keys ? ' keys' : ''}`, hidden: true },
    h('i', { class: 'rim', aria: { hidden: 'true' } }),
    h('div', { class: 'tab', role: 'status' }, avatar(COACH_LOOK, COACH_COLOR, 62), h('span', { class: 'tx' }, what, rate), h('span', { class: 'bar', aria: { hidden: 'true' } }, bar)),
    skip,
    o.keys ? h('div', { class: 'caps', aria: { hidden: 'true' } }, h('span', { class: 'aim' }, caps.w, caps.a, caps.s, caps.d), h('span', { class: 'hands' }, caps.q, caps.e)) : null,
  );
  parent.append(ask, el);

  let kind: Ask | null = null;
  let talked = 0;
  let nudged = 0;
  let slow = false;
  let was = '';
  const words = (): void => {
    line.textContent = kind === 'again' ? tr('再看一遍', 'Watch again') : tr('看我做一遍？', 'Watch me do it?');
    more.textContent = `${o.keys ? tr('按 C，', 'Press C. ') : ''}${kind === 'again' ? tr('这次放慢一点', 'Slower this time') : tr('这一局停着等你', 'Your game waits')}`;
    ask.setAttribute('aria-label', kind === 'again' ? tr('陪练：再看一遍这一段', 'Coach: show this part again') : tr('陪练：把这一段做一遍给你看', 'Coach: show me how to do this part'));
    what.textContent = tr('陪练做给你看', 'Watch the coach');
    (skip.lastElementChild as HTMLElement).textContent = tr('我来', 'My turn');
    was = '?';
  };
  words();
  onLang(words);

  return {
    ask(next, dt, nudge = 0) {
      if (nudge !== nudged) {
        nudged = nudge;
        talked = 0;
        ask.classList.remove('mini');
      }
      if (next !== kind) {
        // 头一回冒出来、看完了换一句：话重新说一遍
        const fresh = !!next;
        kind = next;
        talked = 0;
        if (fresh) words();
        ask.classList.remove('mini');
        ask.hidden = !next;
        if (next === 'first') sfx.tick();
      }
      if (!kind || talked > TALK_S) return;
      talked += dt;
      if (talked > TALK_S) ask.classList.add('mini');
    },
    open(s) {
      slow = s;
      was = '?';
      el.hidden = false;
      el.classList.remove('bye');
      bar.style.width = '0';
    },
    frame(progress, fast, f) {
      bar.style.width = `${(progress * 100).toFixed(1)}%`;
      const note = fast ? tr('快进', 'Fast') : slow ? tr('慢放', 'Slow') : '';
      if (note !== was) {
        was = note;
        rate.textContent = note;
        rate.hidden = !note;
        rate.classList.toggle('fast', fast);
      }
      if (!o.keys) return;
      caps.w.classList.toggle('on', f.ay < -0.3);
      caps.s.classList.toggle('on', f.ay > 0.3);
      caps.a.classList.toggle('on', f.ax < -0.3);
      caps.d.classList.toggle('on', f.ax > 0.3);
      caps.q.classList.toggle('on', f.l);
      caps.e.classList.toggle('on', f.r);
    },
    close() {
      el.hidden = true;
    },
  };
}
