/**
 * 第一次玩，手把手教（3.0）：以前开局就是三二一开始，新来的人不知道左边那个圈是什么、手套要按住还是点一下，
 * 第一关常常爬两步就放下了。现在第一局里一步一步来：推、抓、左右手轮流。教的东西就画在真的摇杆和手套上，
 * 做到了自己往下走（coach-steps.ts），不用按「下一步」。这台设备上会了就再也不出，设置里可以再来一遍。
 */
import './coach.css';
import { sfx } from '../audio/sfx';
import { onLang, tr } from '../i18n';
import { CoachSteps, STEPS, SWAPS, type CoachInput } from './coach-steps';
import { buzz, h, reducedMotion, remember } from './dom';
import { localBox } from './frame';
import { icon } from './icons';

const TAUGHT = 'hang-on:taught';
/** 这台设备上的人会玩了没有。以前玩过的（记着成就、星星）也算会。 */
export function taught(): boolean {
  if (remember(TAUGHT) !== null) return remember(TAUGHT) === '1';
  return ['hang-on:achv', 'hang-on:progress'].some((k) => remember(k) !== null);
}
export const teachAgain = (): void => void remember(TAUGHT, '0');

/** 教人往哪边推：终点在哪边；场地没有终点，往中间。x 是这个人现在站的地方。 */
export function wayIn(level: { w: number; arena?: boolean | undefined; spawn: { x: number }; goal: { x: number; w: number } } | undefined, x?: number): 1 | -1 {
  if (!level) return 1;
  if (level.arena) return (x ?? level.spawn.x) <= level.w / 2 ? 1 : -1;
  return level.goal.x + level.goal.w / 2 >= level.spawn.x ? 1 : -1;
}

export interface Coach {
  /** 每帧：手上是什么样（只在玩的时候叫）。 */
  frame(i: CoachInput, dt: number): void;
  /** 收起来（这一局没了、回大厅了）；没学完下一局接着教。 */
  close(): void;
  /** 没学完就到顶了：早会了，记下来，收起来。 */
  pass(): void;
  readonly open: boolean;
}

/** root：摇杆和手套那一块（.zones 在里面）；keys：没有触屏，教键盘；dir：往哪边走是对的；arena：场地里没有旗子；after：学会以后那一句换成别的（来追我：从头开追）。 */
export function openCoach(parent: HTMLElement, o: { root: HTMLElement; keys: boolean; dir: 1 | -1; arena?: boolean; after?: () => [string, string] }): Coach {
  const steps = new CoachSteps(o.dir);
  const line = h('b');
  const more = h('span');
  const pips = h('span', { class: 'pips', aria: { hidden: 'true' } });
  const skip = h('button', { class: 'skip', id: 'coachSkip', click: () => finish(true) });
  const card = h('div', { class: 'coach-card', role: 'status' }, line, more, pips);
  // 一根拇指：在摇杆上推一下，在手套上按一下
  const thumb = h('i', { class: 'ghost', aria: { hidden: 'true' } });
  const el = h('div', { class: `coach${o.keys ? ' keys' : ''}` }, card, thumb, skip);
  parent.append(el);
  let open = true;
  let shown = '';

  const words = (): [string, string] => {
    const right = o.dir > 0;
    if (steps.slack) {
      const why = tr('推着，手才会往前伸', 'Your hands only reach while you push');
      if (o.keys) return [right ? tr('D 别松，一直按着', 'Keep holding D') : tr('A 别松，一直按着', 'Keep holding A'), why];
      return [right ? tr('方向别松，一直往右推', 'Keep pushing right') : tr('方向别松，一直往左推', 'Keep pushing left'), why];
    }
    switch (steps.step) {
      case 'reach':
        return o.keys
          ? [right ? tr('按住 D，手往右伸', 'Hold D to reach right') : tr('按住 A，手往左伸', 'Hold A to reach left'), tr('W A S D 是方向', 'W A S D aim your hands')]
          : [right ? tr('按住这里，往右推', 'Hold here, push right') : tr('按住这里，往左推', 'Hold here, push left'), tr('推哪边，手就往哪边伸', 'Your hands reach where you push')];
      case 'grab':
        return o.keys ? [tr('方向别松，按住 E 抓住', 'Keep holding, then hold E to grab'), tr('Q 是左手，E 是右手', 'Q is the left hand, E the right')] : [tr('别松手，再按住手套', 'Keep pushing, now hold a glove'), tr('按着就抓紧，一松就放开', 'Hold to grip, lift to let go')];
      case 'swap':
        return o.keys ? [tr('Q、E、Q、E，轮流按', 'Q, E, Q, E, take turns'), tr('一只抓紧了，另一只再往前', 'One hand holds while the other reaches')] : [tr('左、右、左、右，轮流按', 'Left, right, left, right'), tr('方向一直推着，一只抓紧了，另一只再往前', 'Keep pushing. One hand holds while the other reaches')];
      default:
        if (o.after) return o.after();
        if (o.arena) return [tr('会了！接着玩', "That's it! Keep going"), tr('抓紧，别松手', 'Hold on tight')];
        return [tr('会了！爬到旗子那儿', "That's it! Climb to the flag"), tr('掉下去也没事，从检查点接着来', 'If you fall, you come back at the last checkpoint')];
    }
  };
  const draw = (): void => {
    const [a, b] = words();
    line.textContent = a;
    more.textContent = b;
    skip.textContent = tr('我会玩', 'I know how');
    skip.hidden = steps.step === 'done';
    el.dataset.step = steps.slack ? 'reach' : steps.step;
    const at = STEPS.indexOf(steps.step);
    pips.replaceChildren(...(steps.step === 'swap' ? Array.from({ length: SWAPS }, (_, i) => h('i', { class: i < steps.swaps ? 'on' : '' })) : steps.step === 'done' ? [icon('check')] : [0, 1, 2].map((i) => h('i', { class: i < at ? 'on' : i === at ? 'now' : '' }))));
  };
  /** 卡片放在要按的东西上面，尖角指着它；拇指也搬过去。 */
  const place = (): void => {
    const step = steps.slack ? 'reach' : steps.step;
    if (o.keys || step === 'done') {
      thumb.hidden = true;
      card.style.cssText = '';
      return;
    }
    const stick = o.root.querySelector('.stick');
    const gloves = [...o.root.querySelectorAll('.grab')];
    const target = step === 'reach' ? stick : gloves[0];
    if (!target) return;
    const f = localBox(parent);
    const t = localBox(target);
    if (!t.w) return;
    const other = step === 'reach' || !gloves[1] ? t : localBox(gloves[1]);
    const cx = (Math.min(t.x, other.x) + Math.max(t.x + t.w, other.x + other.w)) / 2 - f.x;
    const top = Math.min(t.y, other.y) - f.y;
    thumb.hidden = false;
    const key = [step, Math.round(cx), Math.round(top), Math.round(f.w), Math.round(f.h)].join();
    if (key === shown) return;
    shown = key;
    const w = Math.min(330, f.w * 0.46);
    // 顶上两个角是菜单和表情：卡片高到那一排就让开它们
    card.style.width = `${w}px`;
    const edge = top - 16 - card.offsetHeight < 64 ? 78 : 10;
    const left = Math.max(edge, Math.min(f.w - w - edge, cx - w / 2));
    card.style.cssText = `width:${w}px;left:${left}px;bottom:${f.h - top + 16}px;--tail:${Math.max(26, Math.min(w - 26, cx - left))}px`;
    const mid = (b: { x: number; y: number; w: number; h: number }): [number, number] => [b.x + b.w / 2 - f.x, b.y + b.h / 2 - f.y];
    const [ax, ay] = mid(t);
    const [bx, by] = step === 'reach' ? [ax + o.dir * t.w * 0.36, ay] : step === 'grab' ? mid(other) : mid(other);
    thumb.style.cssText = step === 'grab' ? `--ax:${bx}px;--ay:${by}px;--bx:${bx}px;--by:${by}px` : `--ax:${ax}px;--ay:${ay}px;--bx:${bx}px;--by:${by}px`;
  };
  const finish = (skipped = false): void => {
    if (!open) return;
    remember(TAUGHT, '1');
    if (skipped) {
      sfx.tick();
      close();
    } else setTimeout(close, 2600);
  };
  const offLang = onLang(draw);
  function close(): void {
    if (!open) return;
    open = false;
    offLang();
    el.classList.add('bye');
    setTimeout(() => el.remove(), reducedMotion() ? 0 : 260);
  }
  draw();
  place();
  return {
    frame(i, dt) {
      if (!open) return;
      const was = steps.step;
      if (steps.feed(i, dt)) {
        draw();
        if (steps.step !== was) {
          sfx.star(STEPS.indexOf(was));
          buzz([18, 40, 18]);
          card.classList.remove('hit');
          void card.offsetWidth;
          card.classList.add('hit');
          if (steps.step === 'done') finish();
        } else sfx.tick();
      }
      place();
      // 站着不动七秒：卡片晃一晃
      el.classList.toggle('nudge', steps.stuck > 7 && steps.stuck % 7 < 0.8);
    },
    close,
    pass() {
      remember(TAUGHT, '1');
      close();
    },
    get open() {
      return open;
    },
  };
}
