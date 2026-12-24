/**
 * 来追我（12-24，src/chase.ts）画在大厅和结算页里的几块：卡片、倒数那一句、标题、榜上的一行一行。
 * 「谁追过」、起名字的两张纸在 chase-sheets.ts；出图、发链接的那一张在 chase-card.ts（用到才下）。
 */
import './chase.css';
import { sfx } from '../audio/sfx';
import { chaseLines, chaseTime, gapOf, outcomeOf, type ChaseLine, type ChaseView } from '../chase';
import { getLang, tr } from '../i18n';
import type { Look } from '../look';
import { avatar, h } from './dom';
import { icon } from './icons';

/** 影子的颜色（和 render/stage.ts 里画的那个一样）。 */
export const GHOST = '#cfe3ff';

export const chaseClock = (t: number): string => chaseTime(t, getLang());
/** 「3 个人追过，1 个追上了」；还没有人是空的。 */
export function chaseCount(v: Pick<ChaseView, 'of' | 'won'>): string {
  if (!v.of) return '';
  if (!v.won) return tr(`${v.of} 个人追过，还没人追上`, `${v.of} tried, nobody caught them yet`);
  return v.won === v.of ? tr(`${v.of} 个人追过，都追上了`, `${v.of} tried, all of them caught up`) : tr(`${v.of} 个人追过，${v.won} 个追上了`, `${v.of} tried, ${v.won} caught them`);
}
export const chaseHead = (v: ChaseView): string => (v.own ? tr('你发出去的影子', 'Your own shadow') : tr(`${v.name} 等你来追`, `${v.name} is waiting for you`));

/** 大厅的卡片：这一关的图，前面站着他的影子；谁、几秒、几个人追过。 */
export function chaseCard(v: ChaseView, pic: HTMLElement, level: string): Node[] {
  pic.append(h('span', { class: 'rival' }, avatar(v.look, GHOST, 44)));
  const n = v.old ? tr('这关后来改过，只比时间', 'This level has changed since: time only') : chaseCount(v);
  return [
    pic,
    h(
      'span',
      { class: 'tx' },
      h('span', { class: 'what', text: chaseHead(v) }),
      // （窄的手机上只写几秒，chase.css）
      h('span', { class: 'nm', id: 'chaseTime' }, icon('timer'), h('b', { text: chaseClock(v.t) }), h('i', { text: tr('到顶', ' to the top') })),
      h('span', { class: 'sub', id: 'levelName', text: n ? `${level} · ${n}` : level }),
    ),
    icon('right'),
  ];
}

/** 倒数的时候写的一句（平常那儿是三颗星怎么拿）：追谁、他几秒。 */
export const chaseChip = (c: { name: string; look: Look; t: number }): HTMLElement =>
  h('span', { class: 'chase-chip' }, avatar(c.look, GHOST, 34), tr(`${c.name} ${chaseClock(c.t)}到顶，追上他！`, `${c.name} did it in ${chaseClock(c.t)}. Catch them!`));

/** 追完的标题。 */
export function chaseTitle(v: ChaseView): string {
  const t = v.run?.t ?? v.t;
  const o = outcomeOf(t, v.t);
  if (o === 'tie') return tr('一样快！', 'Dead level!');
  const d = Math.abs(gapOf(t, v.t));
  const s = d.toFixed(d < 0.1 ? 2 : 1);
  if (o === 'won') return v.own ? tr('比自己又快了！', 'Faster than yourself!') : tr('追上了！', 'Caught them!');
  return d <= 5 ? tr(`就差 ${s} 秒！`, `So close: ${s} s!`) : tr(`差 ${s} 秒`, `${s} s behind`);
}
/** 用时后面的一句：比他快几秒，或者他几秒。 */
export function chaseVersus(v: ChaseView): string {
  const t = v.run?.t ?? v.t;
  const d = Math.abs(gapOf(t, v.t));
  const s = d.toFixed(d < 0.1 ? 2 : 1);
  if (v.own) return tr(`上次 ${chaseClock(v.t)}`, `Last time: ${chaseClock(v.t)}`);
  return outcomeOf(t, v.t) === 'won' ? tr(`比${v.name}快 ${s} 秒！`, `${s} s faster than ${v.name}!`) : tr(`${v.name} ${chaseClock(v.t)}`, `${v.name}: ${chaseClock(v.t)}`);
}

/** 榜上的一行一行：追过的人和那个影子照快慢排在一起。rename：自己那一行能点，改朋友看到的名字。 */
export function chaseRows(v: ChaseView, me: { name: string; look: Look; color: string } | null, rename?: () => void): HTMLElement[] {
  const lines = chaseLines(v, me);
  const clock = (l: ChaseLine): HTMLElement => h('span', { class: 'n t', text: chaseClock(l.t) });
  return lines.map((l, i) => {
    const face = avatar(l.look, l.ghost ? GHOST : l.me && me ? me.color : tint(l.name), 46);
    const who = h('span', { class: 'who' }, h('span', { text: l.name }), l.assist ? icon('sprout') : null, l.me && rename ? icon('pencil') : null);
    const tag = l.ghost ? h('span', { class: 'tag ghosty', text: tr('影子', 'Shadow') }) : null;
    const rank = h('span', { class: 'rk', text: String(l.rank === null || !l.me || i < 9 ? i + 1 : l.rank + 1) });
    const kids = [rank, face, who, tag, clock(l)];
    if (l.me && rename) {
      const b = h('button', { class: 'chase-me', id: 'chaseRename', click: () => (sfx.tick(), rename()) }, ...kids);
      b.setAttribute('aria-description', tr('点一下改名字', 'Tap to change your name'));
      return h('li', { class: 'me' }, b);
    }
    return h('li', { class: `${l.me ? 'me' : ''}${l.ghost ? ' ghosty' : ''}` }, ...kids);
  });
}
/** 别人是什么颜色不知道：照名字挑一个，同一个人每次都一样。 */
const TINTS = ['#4fb0f5', '#ffa53c', '#8fd06a', '#b48cf0', '#f7d048', '#f28ca6'];
function tint(name: string): string {
  let n = 7;
  for (const c of name) n = (n * 31 + (c.codePointAt(0) ?? 0)) >>> 0;
  return TINTS[n % TINTS.length] as string;
}
