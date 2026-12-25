/**
 * 追今天的第一名（12-24，src/today.ts）画在大厅和结算页里的几块：大厅里的那一条、每日一关的卡片、倒数那一句、
 * 结算的标题和榜。样子跟来追我是一家（chase.css），第一名多一顶皇冠，底色是金的。
 */
import './chase.css';
import './today.css';
import { sfx } from '../audio/sfx';
import { gapOf, outcomeOf } from '../chase';
import type { Strip } from '../host/today';
import { tr } from '../i18n';
import type { Look } from '../look';
import { bare, crowned, isFirst, todayLines, type TodayView } from '../today';
import { chaseClock, GHOST, tint } from './chase';
import { avatar, h } from './dom';
import { icon } from './icons';

const secs = (d: number): string => Math.abs(d).toFixed(Math.abs(d) < 0.1 ? 2 : 1);

/**
 * 大厅里那一条：今天的第一名是谁、被谁抢走了、昨天守住了没有。level 是今天这一关的名字，mine 是自己的样子和颜色。
 * 要说是谁的时候写两行：上面小字说什么事，下面整行给名字（写在一行里，小手机上名字只剩三个点，12-24）。
 */
export function todayStrip(s: Strip, level: string, mine: { look: Look; color: string } | null): { cls: string; kids: Node[]; label: string } {
  const top = s.top;
  // 小字（没有就只有一行）、大字、贴在右边的几秒
  const [small, text, tail]: [string, string, string] =
    s.kind === 'taken' && top
      ? [tr('你的第一名被抢走了', 'You lost #1 to'), top.name, s.by ? tr(`快 ${secs(s.by)} 秒`, `by ${secs(s.by)} s`) : '']
      : s.kind === 'won'
        ? [tr('昨天的第一名就是你！', 'You finished #1 yesterday!'), tr('今天换了一关', "It's a new level today"), '']
        : s.kind === 'mine' && top
          ? ['', tr('你是今天的第一名', "You're today's #1"), chaseClock(top.t)]
          : s.kind === 'first' && top
            ? [tr('今天的第一名', "Today's #1"), top.name, chaseClock(top.t)]
            : s.kind === 'empty'
              ? ['', tr('今天的第一名还空着，来占上', "Today's #1 spot is still open"), '']
              : ['', tr(`今天的每日一关：${level}`, `Today's level: ${level}`), ''];
  const face = s.kind === 'mine' || s.kind === 'won' ? mine && avatar(crowned(mine.look), mine.color, 46, 'ava', 'cheer') : top ? avatar(crowned(top.look), GHOST, 46, 'ava', 'cheer') : null;
  return {
    cls: `chase-news today-news${s.kind === 'taken' ? ' taken' : ''}`,
    kids: [
      face ?? h('span', { class: 'mark' }, icon(s.kind === 'empty' ? 'crown' : 'calendar')),
      small ? h('span', { class: 'tx two' }, h('small', { text: small }), h('b', { text })) : h('span', { class: 'tx', text }),
      tail ? h('span', { class: 't', text: tail }) : null,
      icon('right'),
    ].filter((x): x is HTMLElement => !!x),
    label: `${tr('每日一关', 'Daily level')}: ${[small, text, tail].filter(Boolean).join(' ')}`,
  };
}

/** 地图上每日一关那一格的小字。 */
export const dailyLead = (lead: { name: string; t: number; me?: true } | null | undefined): string =>
  lead === undefined
    ? tr('每日一关 · 有排行', 'Daily · with a board')
    : lead === null
      ? tr('每日一关 · 第一名还空着', 'Daily · #1 is still open')
      : lead.me
        ? tr(`每日一关 · 你第一 ${chaseClock(lead.t)}`, `Daily · you're #1: ${chaseClock(lead.t)}`)
        : tr(`每日一关 · ${lead.name} ${chaseClock(lead.t)}`, `Daily · ${lead.name}: ${chaseClock(lead.t)}`);

/** 「你第 3，一共 5 个人」「5 个人上榜」。 */
export function todayCount(v: TodayView): string {
  if (!v.of) return '';
  const r = v.mine?.rank;
  return r && r > 1 ? tr(`你第 ${r}，一共 ${v.of} 个人`, `you're #${r} of ${v.of}`) : tr(`${v.of} 个人上榜`, `${v.of} on the board`);
}

/** 大厅的卡片：今天的第一名是谁、几秒；还空着就写到顶就是第一名。mine 是自己的颜色。 */
export function todayCard(v: TodayView, pic: HTMLElement, level: string, mine: string): Node[] {
  const top = v.top;
  if (top) pic.append(h('span', { class: 'rival king' }, avatar(crowned(top.look), top.me ? mine : GHOST, 44)));
  else pic.append(h('span', { class: 'num today' }, icon(top === null ? 'crown' : 'calendar')));
  const n = todayCount(v);
  return [
    pic,
    h(
      'span',
      { class: 'tx' },
      h('span', { class: 'what', text: top?.me ? tr('今天你第一', "You're #1 today") : top ? tr(`第一名 · ${top.name}`, `#1 · ${top.name}`) : top === null ? tr('今天还没人上榜', 'Nobody yet today') : tr('今天大家同一关', 'Same one for everyone') }),
      top ? h('span', { class: 'nm', id: 'todayTime' }, icon('timer'), h('b', { text: chaseClock(top.t) }), h('i', { text: tr('到顶', '') })) : h('span', { class: 'nm', id: 'levelName', text: level }),
      top
        ? h('span', { class: 'sub', id: 'levelName', text: n ? `${level} · ${n}` : level })
        : h('span', { class: 'sub', text: tr('每日一关 · 陪练带路', 'Daily · Coach leads') }),
    ),
    icon('right'),
  ];
}

/** 倒数的时候写的一句：追谁；第一名还空着；自己就是第一名。 */
export function todayChip(v: TodayView): HTMLElement {
  const top = v.top;
  if (top && !top.me) return h('span', { class: 'chase-chip' }, avatar(crowned(top.look), GHOST, 34), h('span', {}, tr('第一名 ', '#1 '), h('b', { text: top.name }), tr(` ${chaseClock(top.t)}，追上他！`, `: ${chaseClock(top.t)}. Catch them!`)));
  if (top) return h('span', { class: 'chase-chip' }, icon('crown'), tr(`你的 ${chaseClock(top.t)} 是第一名，再快一点！`, `Your ${chaseClock(top.t)} is #1. Go even faster!`));
  return h('span', { class: 'chase-chip' }, icon('crown'), tr('第一名还空着，到顶就是你的！', '#1 is still open. Reach the top and take it!'));
}

/** 结算的标题；crown：坐上（还坐着）第一名。 */
export function todayTitle(v: TodayView): { text: string; crown: boolean } {
  const r = v.run;
  if (!r) return { text: '', crown: false };
  if (r.state === 'done' && r.rank === 1) {
    if (r.had !== 'me') return { text: tr('今天你第一！', "You're #1!"), crown: true };
    return { text: r.t < (r.was ?? Infinity) ? tr('又快了！', 'Even faster!') : tr('还是你第一', 'Still #1'), crown: true };
  }
  if (r.him) {
    const o = outcomeOf(r.t, r.him.t);
    if (o === 'tie') return { text: tr('一样快！', 'Dead level!'), crown: false };
    if (o === 'won') return { text: tr('追上了！', 'Caught them!'), crown: false };
    const d = gapOf(r.t, r.him.t);
    return { text: d <= 5 ? tr(`就差 ${secs(d)} 秒！`, `So close: ${secs(d)} s!`) : tr(`差 ${secs(d)} 秒`, `${secs(d)} s behind`), crown: false };
  }
  return { text: tr('到顶了！', 'You made it!'), crown: false };
}

/** 用时后面的一句；good 是绿的。 */
export function todayVersus(v: TodayView): { text: string; good: boolean } {
  const r = v.run;
  if (!r) return { text: '', good: false };
  if (r.him) {
    const d = gapOf(r.t, r.him.t);
    if (d < 0) return { text: tr(`比${r.him.name}快 ${secs(d)} 秒！`, `${secs(d)} s faster than ${r.him.name}!`), good: true };
    // 他几秒，榜上第一行写着；名次回来了就写名次
    if (r.state === 'done' && r.rank !== null) return { text: tr(`今天第 ${r.rank} 名，一共 ${v.of} 个人`, `#${r.rank} of ${v.of} today`), good: false };
    return { text: tr(`${r.him.name} ${chaseClock(r.him.t)}`, `${r.him.name}: ${chaseClock(r.him.t)}`), good: false };
  }
  if (r.was !== undefined) {
    const d = gapOf(r.t, r.was);
    return d < 0 ? { text: tr(`比刚才快 ${secs(d)} 秒！`, `${secs(d)} s faster than before!`), good: true } : { text: tr(`你最快 ${chaseClock(r.was)}`, `Your best: ${chaseClock(r.was)}`), good: false };
  }
  return r.state === 'done' && r.rank === 1 ? { text: tr('今天第一个到顶的', 'First to the top today'), good: true } : { text: '', good: false };
}

/** 榜底下的一句：正在交、没交上去（点一下再交）、守到什么时候、今天自己更快的那一次；没有要说的是 null。 */
export function todayNote(v: TodayView): { text: string; retry?: true } | null {
  const r = v.run;
  if (!r) return null;
  if (r.state === 'sending') return { text: tr('正在交成绩…', 'Sending your time…') };
  if (r.state === 'failed') return { text: tr('网不好，成绩没交上去。点一下再交', 'Your time was not sent. Tap to try again'), retry: true };
  if (r.state === 'refused') return { text: tr('这一次榜上没收', 'The board did not take this run') };
  if (r.rank === 1) return { text: tr('守到半夜 12 点，就是今天的冠军', 'Hold on until midnight and the day is yours') };
  const top = r.rows?.[0];
  if (r.him && outcomeOf(r.t, r.him.t) === 'won' && top && !top.me) return { text: tr(`可是${top.name}刚刚跑出 ${chaseClock(top.t)}`, `But ${top.name} just ran ${chaseClock(top.t)}`) };
  if (r.rank === null) return { text: tr('今天的榜满了，这一次没排进去', "Today's board is full and this run did not make it") };
  return r.best < r.t ? { text: tr(`你今天最快的是 ${chaseClock(r.best)}`, `Your best today is ${chaseClock(r.best)}`) } : null;
}

/** 结算页那张榜的一行一行；rename：自己那一行能点，改榜上的名字。 */
export function todayRows(v: TodayView, me: { name: string; look: Look; color: string } | null, rename?: () => void): HTMLElement[] {
  if (!me) return [];
  return todayLines(v, { name: me.name, look: me.look }).map((l) => {
    const face = avatar(l.rank === 1 ? crowned(l.look) : bare(l.look), l.me ? me.color : tint(l.name), 46);
    const kids = [
      h('span', { class: 'rk', text: String(l.rank) }),
      face,
      h('span', { class: 'who' }, h('span', { text: l.name }), l.assist ? icon('sprout') : null, l.me && rename ? icon('pencil') : null),
      h('span', { class: 'n t', text: chaseClock(l.t) }),
    ];
    if (l.me && rename) {
      const b = h('button', { class: 'chase-me', id: 'todayRename', click: () => (sfx.tick(), rename()) }, ...kids);
      b.setAttribute('aria-description', tr('点一下改名字', 'Tap to change your name'));
      return h('li', { class: 'me' }, b);
    }
    return h('li', { class: l.me ? 'me' : '' }, ...kids);
  });
}

/** 这一局跑完，最大的键是哪个：坐上（守住）第一名就叫朋友来抢，不然再追一次。 */
export const todaySend = (v: TodayView): boolean => v.run?.state === 'done' && v.run.rank === 1 && (v.run.had !== 'me' || v.run.t < (v.run.was ?? Infinity));
export { isFirst };
