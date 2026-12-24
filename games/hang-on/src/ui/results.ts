/**
 * 结算（3.0）：三颗大星一颗颗砸下来，用时，下面是每个人；一个大「下一关」。以前是一张写满字的纸，一个人玩也夸「好队友」。
 * 主机、加入的手机、电视局的手柄同一块：主机算好的 Results 加上每个人的名字颜色样子。
 */
import './results.css';
import { sfx } from '../audio/sfx';
import { goalShort } from '../goal-text';
import { onLang, tr } from '../i18n';
import type { Look } from '../look';
import type { Results } from '../net/protocol';
import type { PartyView } from '../party';
import type { GameMode } from '../physics/world';
import { outcomeOf, type ChaseView } from '../chase';
import { resultsTitle, teamName, versus } from '../results';
import { isFirst, type TodayView } from '../today';
import { chaseRows, chaseTitle, chaseVersus } from './chase';
import { avatar, h, reducedMotion } from './dom';
import { localBox } from './frame';
import { envelope, ingot, star } from './glyphs';
import { icon, type IconName } from './icons';
import { partyBoard } from './party';
import { crown } from './party-art';
import { rich } from './pics';
import { todayNote, todayRows, todaySend, todayTitle, todayVersus } from './today';

export interface ResultPerson {
  name: string;
  color: string;
  look: Look;
  me?: boolean;
}
export interface ResultsModel {
  r: Results;
  people: ResultPerson[];
  /** 高手几秒。 */
  par?: number;
  /** 一个人闯关：这一局以前自己最快几秒（影子那一次）；头一回到顶没有。 */
  best?: number;
  /** 关名（「3. 筷子桥」）。 */
  level: string;
  hasNext: boolean;
  rain?: boolean;
  /** 精彩回放录到了什么事。 */
  replay?: { zh: string; en: string };
  /** 每日一关：成绩交得怎么样了；能不能看榜。 */
  daily?: string;
  board?: boolean;
  /** 追今天的第一名（12-24）：一个人闯每日一关，刚跑完的这一次排第几、今天的榜。 */
  today?: TodayView;
  /** 观众那一行（谁先掉、谁押得准）。 */
  crowd?: string;
  /** 派对夜（12-23）：出的是记分板、领奖台（party.ts）；me：我是哪一行，code：电视上写着房间码。 */
  party?: PartyView;
  me?: string;
  code?: string;
  /** 来追我（12-24）：刚追完的是谁的影子、快慢、谁追过。 */
  chase?: ChaseView;
  /** 这一次能不能做成影子发给朋友（一个人闯关到了顶，这台设备记下来了）。 */
  canChase?: boolean;
}
export interface ResultsActions {
  next(): void;
  again(): void;
  lobby(): void;
  rain(): void;
  replay(): void;
  board(): void;
  /** 晒一下：出一张这一局的图（电视上没有这一项）。 */
  card?(m: ResultsModel): void;
  /** 来追我：把影子发给朋友（追上了就是回敬）；改朋友看到的名字。 */
  chase?(): void;
  rename?(): void;
  /** 没交上去的成绩再交一次。 */
  retry?(): void;
}
export interface ResultsView {
  readonly el: HTMLElement;
  set(m: ResultsModel | null): void;
  /** 到顶的几个人站在画面的哪一块接着蹦（Stage.podium）；没在结算、背后没有画面、挤得放不下是 null。 */
  scene(): { left: number; top: number; width: number; height: number } | null;
}

/** 和影子比的那一局（来追我、今天的第一名）写什么、最大的键是哪个。 */
interface Duel {
  title: string;
  crown?: boolean;
  versus: string;
  good: boolean;
  rows: HTMLElement[];
  note: { text: string; retry?: boolean } | null;
  /** 赢了：最大的键是把影子发出去，写着这几个字；没赢是空的，最大的键是再来。 */
  send: string;
  again: { full: string; short: string };
  /** 「发给朋友」缩成图标的时候念出来的。 */
  share: string;
}
function duelOf(m: ResultsModel, rename?: () => void): Duel | null {
  const p0 = m.people[0];
  const me = p0 ? { name: p0.name, look: p0.look, color: p0.color } : null;
  const share = tr('让朋友来追', 'Challenge a friend');
  const cv = m.chase?.run ? m.chase : null;
  if (cv) {
    const won = outcomeOf(cv.run?.t ?? cv.t, cv.t) === 'won';
    const state = cv.own ? 'done' : cv.run?.state;
    return {
      title: chaseTitle(cv),
      versus: chaseVersus(cv),
      good: won,
      rows: chaseRows(cv, me, rename),
      note: state === 'sending' ? { text: tr(`正在告诉 ${cv.name}…`, `Letting ${cv.name} know…`) } : state === 'failed' ? { text: tr('网不好，成绩没交上去。点一下再交', 'Your time was not sent. Tap to try again'), retry: true } : null,
      send: won && !cv.own ? tr(`回敬 ${cv.name}`, 'Send it back') : '',
      again: { full: tr('再追一次', 'Chase again'), short: tr('再追', 'Again') },
      share,
    };
  }
  const tv = m.today?.run ? m.today : null;
  if (!tv) return null;
  const t = todayTitle(tv);
  const vs = todayVersus(tv);
  const chasing = !!tv.run?.him && !isFirst(tv);
  return {
    title: t.text,
    crown: t.crown,
    versus: vs.text,
    good: vs.good,
    rows: todayRows(tv, me, rename),
    note: todayNote(tv),
    send: todaySend(tv) ? tr('叫朋友来抢', 'Dare a friend') : '',
    again: chasing ? { full: tr('再追一次', 'Chase again'), short: tr('再追', 'Again') } : { full: tr('再快一点', 'Go faster'), short: tr('再来', 'Again') },
    share,
  };
}

export const time = (s: number): string => (s >= 60 ? `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}` : s.toFixed(1));

/** live：背后有没有真画面（电视局的手柄没有）。 */
export function mountResults(parent: HTMLElement, act: ResultsActions, opts: { tv?: boolean; live?: () => boolean } = {}): ResultsView {
  const el = h('section', { class: opts.tv ? 'results tv' : 'results', id: 'results', hidden: true, aria: { live: 'polite' } });
  parent.append(el);
  let last: ResultsModel | null = null;
  /** 记分板爬过的是哪一晚、哪一局：看完精彩回放回来，不再爬一遍。 */
  let climbed = '';
  const board = partyBoard(el, { next: act.next, again: act.again, lobby: act.lobby, replay: act.replay, ...(act.card ? { card: () => last && act.card?.(last) } : {}) });
  let shown = '';
  const key = (id: string, cls: string, kids: (Node | string)[], fn: () => void): HTMLButtonElement =>
    h('button', { class: cls, id, click: () => (sfx.tick(), fn()) }, ...kids);

  /** 顺手的键：横着的手机上只剩图标，和「再来」「大厅」排一行。 */
  const extra = (id: string, ic: IconName, text: string, fn: () => void): HTMLButtonElement => {
    const b = key(id, 'key more', [icon(ic), h('span', { class: 'tx', text })], fn);
    b.setAttribute('aria-label', text);
    return b;
  };

  /** 空的一块：背后的真画面里，到顶的几个人就在这儿蹦。 */
  const stage = h('div', { class: 'res-stage', aria: { hidden: 'true' } });

  const render = (m: ResultsModel, fresh: boolean): void => {
    const { r } = m;
    if (m.party) {
      el.classList.remove('live', 'fresh');
      const night = `${m.party.rounds.map((x) => x.id).join()}|${m.party.at}`;
      const first = fresh && night !== climbed;
      climbed = night;
      board.set({ v: m.party, title: resultsTitle(r, (i) => m.people[i]?.name ?? `P${i + 1}`), ...(m.me ? { me: m.me } : {}), ...(m.code ? { code: m.code } : {}), ...(m.replay ? { replay: m.replay } : {}) }, first);
      return;
    }
    const live = opts.live?.() ?? false;
    // 只有这台设备上玩的人能改名字（电视上的那个人在手机上改）
    const duel = duelOf(m, m.people[0]?.me ? act.rename : undefined);
    el.classList.toggle('live', live);
    const mode: GameMode = r.mode ?? 'climb';
    const climb = mode === 'climb' || mode === 'team';
    const name = (i: number): string => m.people[i]?.name ?? `P${i + 1}`;
    const solo = m.people.length <= 1;
    const face = (i: number, px: number): Node => {
      const p = m.people[i];
      return p ? avatar(p.look, p.color, px) : h('span');
    };
    const goals = r.goals ?? [];
    // 电视局的手柄背后没有画面：自己的糯米团在这儿蹦（没赢的站着）
    const me = m.people.findIndex((p) => p.me);
    const won = climb || !!r.winners?.includes(me);
    const p = m.people[me];
    const mine = !live && p ? h('span', { class: won ? 'res-me won' : 'res-me' }, avatar(p.look, p.color, 128, 'ava', won ? 'cheer' : 'stand')) : null;
    // ---- 上面：星、标题、用时
    const stars = goals.length
      ? h(
          'ul',
          { class: 'big-stars', id: 'goalList', label: tr(`${goals.filter((g) => g.ok).length} 颗星，一共 ${goals.length} 颗`, `${goals.filter((g) => g.ok).length} of ${goals.length} stars`) },
          // 每颗星底下写着怎么才有它：没拿到的也知道差在哪
          ...goals.map((g, i) =>
            h('li', { class: g.ok ? 'bs on' : 'bs', style: `--i:${i}` }, h('span', { class: 'st' }, star(g.ok), g.fresh ? h('i', { class: 'new', text: tr('新', 'New') }) : null), h('span', { class: 'cap', text: goalShort(g.key, g.target) })),
          ),
        )
      : null;
    const fast = climb && m.par && r.time <= m.par;
    const head = h(
      'div',
      { class: 'res-head' },
      stars,
      h('h2', { id: 'winTitle' }, duel?.crown ? crown() : null, duel ? duel.title : resultsTitle(r, name)),
      h(
        'p',
        { class: 'res-time' },
        icon('timer'),
        h('b', { id: 'winTime', text: time(r.time) }),
        duel
          ? h('span', { class: duel.good ? 'fast' : '', id: 'versus', text: duel.versus })
          : climb && m.best !== undefined
          ? h('span', { class: r.time < m.best ? 'fast' : '', id: 'versus', text: versus(r.time, m.best) })
          : climb && m.par
            ? h('span', { class: fast ? 'fast' : '', text: fast ? tr(`比高手的 ${m.par} 秒还快！`, `Faster than the pros (${m.par} s)!`) : tr(`高手 ${m.par} 秒`, `Pros: ${m.par} s`) })
            : null,
      ),
      r.envelopes && r.envelopes.got
        ? h('p', { class: 'res-env' }, envelope(true), h('span', {}, tr(`这一局捡到 ${r.envelopes.got} / ${r.envelopes.of}`, `${r.envelopes.got} of ${r.envelopes.of} this run`), r.envelopes.fresh ? h('b', { text: tr(`，扭蛋机多了 ${r.envelopes.fresh} 个`, `, ${r.envelopes.fresh} new for the prize machine`) }) : null))
        : null,
      r.escort ? h('p', { class: 'res-env' }, ingot(), tr('大元宝也送到了', 'The big ingot made it too')) : null,
      m.daily && !m.today?.run ? h('p', { class: 'res-line' }, icon('calendar'), h('span', { id: 'dailyLine', text: m.daily })) : null,
      m.crowd ? h('p', { class: 'res-line' }, icon('eye'), h('span', { id: 'crowdLine', text: m.crowd })) : null,
      live ? stage : mine,
    );

    // ---- 下面：每个人
    const rows: HTMLElement[] = [];
    const row = (i: number, rank: string | null, note: string, tag = ''): HTMLElement =>
      h('li', { class: m.people[i]?.me ? 'me' : '' }, rank === null ? null : h('span', { class: 'rk', text: rank }), face(i, 46), h('span', { class: 'who', text: name(i) }), h('span', { class: 'n', text: note }), tag ? h('span', { class: 'tag', text: tag }) : null);
    const falls = (n: number): string => (n ? tr(`摔了 ${n} 次`, `${n} ${n === 1 ? 'fall' : 'falls'}`) : tr('一次没摔', 'no falls'));
    if (duel) rows.push(...duel.rows);
    else if (climb && !solo) {
      // 摔得最多的是「今晚的汤圆」；抓得最多的是「抓王」
      const most = Math.max(...r.deaths);
      const grab = Math.max(...r.grabs);
      const order = r.deaths.map((_, i) => i).sort((a, b) => (r.deaths[a] ?? 0) - (r.deaths[b] ?? 0));
      for (const i of order) rows.push(row(i, null, `${falls(r.deaths[i] ?? 0)} · ${tr(`抓 ${r.grabs[i] ?? 0} 下`, `${r.grabs[i] ?? 0} grabs`)}`, most > 0 && r.deaths[i] === most && r.deaths.filter((d) => d === most).length === 1 ? tr('今晚的汤圆', 'Tonight’s dumpling') : grab > 0 && r.grabs[i] === grab && r.grabs.filter((g) => g === grab).length === 1 ? tr('抓王', 'Best grip') : ''));
    } else if (climb && solo) {
      rows.push(h('li', { class: 'me' }, face(0, 46), h('span', { class: 'who', text: name(0) }), h('span', { class: 'n', text: `${falls(r.deaths[0] ?? 0)} · ${tr(`抓 ${r.grabs[0] ?? 0} 下`, `${r.grabs[0] ?? 0} grabs`)}` })));
    } else if (r.order) {
      r.order.forEach(([i, t], k) => {
        const team = r.teams?.[i];
        rows.push(row(i, String(k + 1), t === null ? (mode === 'last' ? tr('下一局上', 'plays next round') : tr('没到终点', 'did not finish')) : mode === 'last' ? tr(`撑了 ${t.toFixed(1)} 秒`, `${t.toFixed(1)} s`) : `${t.toFixed(1)} s`, team === undefined ? '' : teamName(team)));
      });
    } else {
      const score = r.rounds ?? r.caught ?? [];
      const order = m.people.map((_, i) => i).sort((a, b) => (score[b] ?? 0) - (score[a] ?? 0));
      order.forEach((i, k) => rows.push(row(i, String(k + 1), mode === 'gold' ? tr(`赢 ${score[i] ?? 0} 局`, `${score[i] ?? 0} rounds`) : tr(`接到 ${score[i] ?? 0} 个`, `${score[i] ?? 0} caught`))));
    }
    const betrayals = solo ? [] : r.betrayals.slice(0, 3);
    const side = h(
      'div',
      { class: 'res-side' },
      h('ol', { id: 'deathList' }, ...rows),
      betrayals.length
        ? h('div', { class: 'betray' }, h('h3', { text: tr('谁松的手', 'Who let go') }), h('ul', { id: 'betrayList' }, ...betrayals.map(([by, victim, n]) => h('li', { text: tr(`${name(by)} 放掉了 ${name(victim)}${n > 1 ? ` ×${n}` : ''}`, `${name(by)} dropped ${name(victim)}${n > 1 ? ` ×${n}` : ''}`) }))))
        : null,
    );
    // 榜自己滚，这一句不跟着滚。没交上去的那一句是个键；别的手机上点不了（成绩在主机那边），就只说一声
    const note = !duel?.note
      ? null
      : duel.note.retry && act.retry
        ? key('chaseLine', 'res-chase-note', [duel.note.text], act.retry)
        : h('p', { class: 'res-chase-note', id: 'chaseLine', text: duel.note.retry ? tr('网不好，这次的成绩没交上去', 'Bad connection: this time was not sent') : duel.note.text });
    const nextText = mode === 'rain' ? tr('接着闯关', 'Keep climbing') : mode === 'last' || mode === 'gold' ? tr('换个场地', 'Next arena') : tr('下一关', 'Next level');
    // 568 宽的小手机上英文放不下，换短的（results.css）
    const again = h('span', { class: 'say', data: { short: duel?.again.short ?? tr('再来', 'Again') }, text: duel?.again.full ?? (climb ? tr('再来一次', 'Play again') : tr('再来一局', 'Rematch')) });
    // 和影子比：赢了，最大的键是发出去（回敬、叫朋友来抢）；没赢，最大的键是再来，「发给朋友」缩成一个图标
    const send = m.canChase && act.chase ? act.chase : null;
    const beat = !!duel?.send && !!send;
    const eggText = tr('彩蛋：红包雨！', 'Secret: envelope rain!');
    const egg = m.rain ? key('rainBtn', duel ? 'key coral egg' : 'key coral', [envelope(true), h('span', { class: 'tx', text: eggText })], act.rain) : null;
    egg?.setAttribute('aria-label', eggText);
    const keys = h(
      'div',
      { class: 'res-keys' },
      duel
        ? h(
            'div',
            // 横着的手机：彩蛋缩成一个红包，站在大键旁边，榜才放得下三行
            { class: 'res-top' },
            beat && send ? key('chaseBtn', 'key sun big', [icon('share'), h('span', { class: 'tx', text: duel.send })], send) : key('againBtn', 'key sun big', [icon('redo'), again], act.again),
            egg,
          )
        : m.hasNext
          ? key('nextBtn', 'key sun big', [nextText, icon('right')], act.next)
          : mode === 'rain'
            ? null
            : // 没有下一关（每日一关、自制关、最后一关）：最大的键是再来一次，自己占一行（以前和四个小键挤一排，字被切掉）
              key('againBtn', 'key sun big', [icon('redo'), again], act.again),
      !duel && send ? key('chaseBtn', 'key sky', [icon('share'), tr('让朋友来追', 'Challenge a friend')], send) : null,
      duel ? null : egg,
      h(
        'div',
        { class: 'res-two' },
        duel && m.hasNext ? key('nextBtn', 'key', [nextText, icon('right')], act.next) : null,
        mode === 'rain' || duel || !m.hasNext ? null : key('againBtn', 'key', [icon('redo'), again], act.again),
        key('lobbyBtn2', 'key', [icon('users'), tr('回房间', 'Room')], act.lobby),
        duel && beat ? extra('againBtn', 'redo', duel.again.full, act.again) : null,
        duel && !beat && send ? extra('chaseBtn', 'share', duel.share, send) : null,
        m.replay ? extra('replayBtn', 'film', tr(`回放：${m.replay.zh}`, `Replay: ${m.replay.en}`), act.replay) : null,
        m.board ? extra('dailyBoardBtn', 'trophy', tr('今日排行', "Today's board"), act.board) : null,
        // （来追我不出这个：发给朋友的那张图就是它，小手机上几个键也才放得下）
        act.card && !duel ? extra('cardBtn', 'camera', tr('晒一下', 'Show it off'), () => act.card?.(m)) : null,
      ),
    );
    el.classList.toggle('fresh', fresh && !reducedMotion());
    // 星星一颗颗砸下来，砸一下响一下（和 results.css 的节奏对着）
    if (fresh) goals.filter((g) => g.ok).forEach((g, k) => setTimeout(() => last && sfx.star(k), reducedMotion() ? 0 : 430 + goals.indexOf(g) * 280));
    el.replaceChildren(h('div', { class: 'res-card' }, h('p', { class: 'res-level' }, ...rich(m.level)), head, h('div', { class: 'res-right' }, side, note, keys)));
    // 榜放不下：滚到看得见自己那一行
    const own = side.querySelector<HTMLElement>('li.me');
    if (own && side.scrollHeight > side.clientHeight + 1) side.scrollTop = Math.max(0, own.offsetTop - side.offsetTop + own.offsetHeight + 6 - side.clientHeight);
  };
  onLang(() => last && render(last, false));

  return {
    el,
    scene() {
      if (el.hidden || !stage.isConnected) return null;
      const b = localBox(stage);
      return b.h < 78 || b.w < 120 ? null : { left: b.x, top: b.y, width: b.w, height: b.h };
    },
    set(m) {
      last = m;
      el.hidden = !m;
      if (!m) {
        shown = '';
        board.clear();
        return;
      }
      const sig = JSON.stringify(m);
      if (sig === shown) return;
      const fresh = shown === '';
      shown = sig;
      render(m, fresh);
    },
  };
}
