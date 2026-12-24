/**
 * 派对夜的记分板和领奖台（12-23，规矩在 src/party.ts）。
 *
 * 记分板：一双筷子从红汤里挑起几根面条，一人挂一根，打完一局按得的分往上爬，爬一格响一声；领先的戴上皇冠（下一局在画面里也戴着）。
 * 右边是今晚的五局、下一局玩什么、怎么记分，谁按「下一局」都行。
 * 打完五局：先照样往上爬，然后换成领奖台：前三名站在摞起来的蒸笼上，筷子夹着皇冠放到冠军头上，别的人一人一个名头。
 *
 * 主机、电视、加入的手机、电视局的手柄同一块，数都从菜单（Menu.party）来，动画各放各的。
 */
import './party.css';
import { sfx } from '../audio/sfx';
import { pickLang, tr } from '../i18n';
import type { Look } from '../look';
import { heightOf, leaders, standings, type PartyKind, type PartyRow, type PartyView, type Standing } from '../party';
import { awardName, awardNote, kindHow, kindName, kindRules, roundTitle } from '../party-text';
import { avatar, h, reducedMotion } from './dom';
import { envelope, ingot } from './glyphs';
import { icon, type IconName } from './icons';
import { chopstick, crown, rays, steam, steamer, tail, wave } from './party-art';
import { shot } from './shots';

export interface PartyModel {
  v: PartyView;
  /** 我是哪一行（电视上没有）。 */
  me?: string;
  /** 刚打完的那一局：「阿二 撑到了最后！」。 */
  title: string;
  /** 电视上写着：半路也能进来。 */
  code?: string;
  replay?: { zh: string; en: string };
}
export interface PartyActions {
  next(): void;
  /** 打完了：再来一晚。 */
  again(): void;
  lobby(): void;
  replay?(): void;
  card?(): void;
}

const KIND_ICON: Record<PartyKind, IconName> = { rain: 'gift', last: 'hand', climb: 'climb', gold: 'coins', race: 'flag' };
/** 每种玩法的小图：红包、元宝有画好的，别的是线图标。 */
export const kindArt = (k: PartyKind): Element => (k === 'rain' ? envelope(true) : k === 'gold' ? ingot() : icon(KIND_ICON[k]));

/** 派对夜里皇冠要自己挣：自己选了皇冠当帽子的，先摘下来（和画面里一样，host/main.ts 的 dress）。 */
const bare = (look: Look): Look => (look.hat === 'crown' ? { ...look, hat: 'none' } : look);

/** 今晚的五局：一局一个小碟子，打过的盖上那一局最好的人，下一局亮着。 */
export function plates(v: PartyView, cls = ''): HTMLElement {
  return h(
    'ol',
    { class: `plates ${cls}`.trim(), label: tr('今晚的五局', "Tonight's five rounds") },
    ...v.rounds.map((r, i) => {
      const state = i < v.at ? 'done' : i === v.at ? 'now' : '';
      const top = i < v.at ? Math.max(...v.rows.map((x) => x.got[i] ?? 0)) : 0;
      const best = i < v.at ? v.rows.filter((x) => (x.got[i] ?? 0) === top && top > 0) : [];
      const li = h('li', { class: `plate ${state}`.trim(), title: pickLang(kindName(r.kind)) }, h('span', { class: 'dish' }, kindArt(r.kind)));
      if (best.length === 1 && best[0]) li.append(h('span', { class: 'win' }, avatar(bare(best[0].look), best[0].color, 56)));
      else if (state === 'done') li.append(h('span', { class: 'ok' }, icon('check')));
      if (i === v.rounds.length - 1 && state !== 'done') li.append(h('i', { class: 'x2', text: '×2' }));
      return li;
    }),
  );
}

/** 倒数底下的几个小牌子：怎么记分；谁领先（他戴着皇冠）。主机和看画面的手机一样。 */
export function countChips(v: PartyView): HTMLElement[] {
  const r = v.rounds[v.at];
  if (!r) return [];
  const lead = v.rows.filter((x) => leaders(v).includes(x.key)).map((x) => x.name);
  return [
    ...kindRules(r.kind, v.at === v.rounds.length - 1).map((w) => h('span', { class: 'rule', text: pickLang(w) })),
    ...(lead.length ? [h('span', { class: 'rule' }, crown(), tr(`${lead.join('、')} 领先`, `${lead.join(' & ')} ${lead.length > 1 ? 'lead' : 'leads'}`))] : []),
  ];
}

export interface PartyBoard {
  /** fresh：刚从那一局出来，爬给大家看；不然直接摆好。 */
  set(m: PartyModel, fresh: boolean): void;
  clear(): void;
}

export function partyBoard(el: HTMLElement, act: PartyActions): PartyBoard {
  let timers: ReturnType<typeof setTimeout>[] = [];
  let model: PartyModel | null = null;
  /** 正在爬：这时候来的新数（谁进来了、走了）先记着，爬完再照着画。 */
  let busy = false;
  let pending = false;
  let shown: 'board' | 'podium' | null = null;
  const at = (ms: number, fn: () => void): void => void timers.push(setTimeout(fn, ms));
  const stop = (): void => {
    for (const t of timers) clearTimeout(t);
    timers = [];
    busy = pending = false;
  };
  const key = (id: string, cls: string, kids: (Node | string)[], fn: () => void): HTMLButtonElement => h('button', { class: cls, id, click: () => (sfx.tick(), fn()) }, ...kids);
  const small = (id: string, ic: IconName, text: string, fn: () => void): HTMLButtonElement => {
    const b = key(id, 'key more', [icon(ic), h('span', { class: 'tx', text })], fn);
    b.setAttribute('aria-label', text);
    return b;
  };
  const lobbyKey = (): HTMLButtonElement => key('lobbyBtn2', 'key', [icon('users'), tr('回房间', 'Room')], act.lobby);

  /**
   * 横着的手机上右边那一列放不下（英文长、安卓换了宽字体）：先不写谁领先，再不写怎么记分，倒数的时候都还会写。
   * 底下的键一直在。转屏、字体晚到了都重新量。
   */
  const fit = (side: HTMLElement): void => {
    const card = side.querySelector('.nx');
    const over = (): boolean => side.scrollHeight > side.clientHeight + 1 || (!!card && card.scrollHeight > card.clientHeight + 1);
    side.classList.remove('less', 'least');
    if (over()) side.classList.add('less');
    if (over()) side.classList.add('least');
  };
  const watch = new ResizeObserver((list) => list.forEach((e) => fit(e.target as HTMLElement)));

  // ---------------------------------------------------------------- 面条记分板

  interface Climber {
    row: PartyRow;
    before: number;
    got: number;
    li: HTMLElement;
    up: HTMLElement;
    total: HTMLElement;
    plus: HTMLElement;
  }

  const board = (m: PartyModel, fresh: boolean): void => {
    shown = 'board';
    const { v } = m;
    const people = v.rows.length;
    const list = standings(v);
    const of = (r: PartyRow): Standing => list.find((s) => s.row === r) as Standing;
    const was = leaders(v, v.at - 1);
    const now = leaders(v);
    const move = fresh && !reducedMotion();
    const climbers = v.rows.map((row, i): Climber => {
      const s = of(row);
      const look = bare(row.look);
      const total = h('b', { class: 'tot', text: String(move ? s.before : s.total) });
      const plus = h('i', { class: 'plus', text: s.got ? `+${s.got}` : '' });
      const up = h(
        'div',
        { class: 'climber', style: `--h:${heightOf(move ? s.before : s.total, people)}` },
        h('span', { class: 'strand' }),
        tail(),
        avatar(look, row.color, 150, 'ava l', 'climbL'),
        avatar(look, row.color, 150, 'ava r', 'climbR'),
        h('span', { class: 'tag' }, total, plus),
      );
      const li = h('li', { class: `nd${row.key === m.me ? ' me' : ''}${row.off ? ' off' : ''}`, style: `--i:${i}` }, up, h('span', { class: 'nm', text: row.name }));
      return { row, before: s.before, got: s.got ?? 0, li, up, total, plus };
    });
    const wear = (keys: readonly string[], fall: boolean): void => {
      for (const c of climbers) {
        const has = c.up.querySelector('.crown');
        const want = keys.includes(c.row.key);
        if (want && !has) {
          const k = crown();
          if (fall) k.classList.add('fall');
          c.up.append(k);
        } else if (!want && has) {
          has.classList.add('gone');
          at(420, () => has.remove());
        }
      }
    };
    wear(move ? was : now, false);

    const pot = h(
      'div',
      { class: 'pot', role: 'img', label: list.map((s) => tr(`第 ${s.place} 名 ${s.row.name} ${s.total} 分`, `#${s.place} ${s.row.name} ${s.total}`)).join(tr('，', ', ')) },
      steam(),
      steam(),
      h('div', { class: 'sticks back' }, chopstick()),
      wave('far', '#8f2a22', '#c9503a'),
      h('ol', { class: 'noodles', style: `--n:${people}`, data: { n: String(people) } }, ...climbers.map((c) => c.li)),
      h('div', { class: 'sticks' }, chopstick()),
      wave('near', '#c9402f', '#ff8a5c'),
      h('div', { class: 'names' }, ...climbers.map((c) => h('span', { class: c.row.key === m.me ? 'me' : '', text: c.row.name }))),
    );
    const next = v.rounds[v.at];
    const go = next
      ? key('nextBtn', 'key sun big', [tr('下一局', 'Next round'), icon('right')], act.next)
      : key('nextBtn', 'key sun big', [icon('crown'), tr('颁奖', 'The crowning')], () => podium(model as PartyModel, true));
    const leadLine = now.length ? v.rows.filter((r) => now.includes(r.key)).map((r) => r.name).join(tr('、', ' & ')) : '';
    const card = next
      ? h(
          'div',
          { class: 'nx' },
          h('span', { class: 'nx-pic' }, shot(next.id, next.world, false), h('span', { class: 'kd' }, kindArt(next.kind))),
          h('span', { class: 'tx' }, h('small', { text: v.at === v.rounds.length - 1 ? tr('压轴局', 'Finale') : tr(`第 ${v.at + 1} 局`, `Round ${v.at + 1}`) }), h('b', { text: pickLang(kindName(next.kind)) })),
          h('p', { text: pickLang(kindHow(next.kind)) }),
          h('span', { class: 'rules' }, ...kindRules(next.kind, v.at === v.rounds.length - 1).map((w) => h('i', { text: pickLang(w) }))),
        )
      : h('div', { class: 'nx last' }, h('span', { class: 'kd' }, icon('crown')), h('b', { text: tr('五局打完了', 'All five rounds done') }), h('p', { text: tr('面条爬到最上面的，就是今晚的冠军', "Whoever climbed highest is tonight's champion") }));
    const line = next && leadLine ? h('p', { class: 'lead' }, crown(), h('span', { text: tr(`${leadLine} 领先，戴着皇冠打下一局`, `${leadLine} ${now.length > 1 ? 'lead' : 'leads'} and wears the crown next round`) })) : null;
    el.replaceChildren(
      h(
        'div',
        { class: 'pt' },
        h('header', {}, h('p', { class: 'res-level', text: pickLang(roundTitle(v.rounds, v.at - 1)) }), h('h2', { id: 'winTitle', text: m.title })),
        pot,
        h(
          'div',
          { class: 'pt-side' },
          plates(v),
          card,
          line,
          h('div', { class: 'res-keys' }, go, h('div', { class: 'res-two' }, lobbyKey(), m.replay && act.replay ? small('replayBtn', 'film', tr(`回放：${m.replay.zh}`, `Replay: ${m.replay.en}`), act.replay) : null)),
          m.code ? h('p', { class: 'join', text: tr(`半路也能进来：手机打开 changle.ca/hang-on/pad，房间码 ${m.code}`, `Latecomers welcome: changle.ca/hang-on/pad, code ${m.code}`) }) : null,
        ),
      ),
    );

    watch.disconnect();
    const side = el.querySelector<HTMLElement>('.pt-side');
    if (side) watch.observe(side);

    const settle = (): void => {
      busy = false;
      for (const c of climbers) {
        c.up.style.setProperty('--h', String(heightOf(c.before + c.got, people)));
        c.total.textContent = String(c.before + c.got);
        c.plus.classList.toggle('on', c.got > 0);
        c.up.classList.remove('climbing');
      }
      wear(now, move);
      if (move && now.join() !== was.join() && now.length) sfx.star(3);
      go.disabled = false;
      if (pending && next) {
        pending = false;
        return board(model as PartyModel, false);
      }
      if (!next && fresh) at(move ? 2300 : 1200, () => podium(model as PartyModel, true));
    };
    if (!move) return settle();
    // 一格一格往上爬：谁得的分多，谁爬得最久
    busy = true;
    go.disabled = true;
    const most = Math.max(0, ...climbers.map((c) => c.got));
    const gap = Math.min(180, 2000 / Math.max(1, most));
    for (let k = 1; k <= most; k++)
      at(700 + k * gap, () => {
        sfx.climb(k - 1);
        for (const c of climbers) {
          if (c.got < k) {
            c.up.classList.remove('climbing');
            c.plus.classList.toggle('on', c.got > 0);
            continue;
          }
          c.up.classList.add('climbing');
          c.up.classList.toggle('flip', k % 2 === 1);
          c.up.style.setProperty('--h', String(heightOf(c.before + k, people)));
          c.total.textContent = String(c.before + k);
        }
      });
    at(700 + most * gap + 320, settle);
  };

  // ---------------------------------------------------------------- 领奖台

  const podium = (m: PartyModel, fresh: boolean): void => {
    stop();
    shown = 'podium';
    const { v } = m;
    const list = standings(v);
    const champs = list.filter((s) => s.place === 1);
    const names = champs.map((s) => s.row.name).join(tr('、', ' & '));
    // 第二名分一样多：是看压轴那一局分出来的，写一句
    const tied = champs.length === 1 && list[1]?.total === champs[0]?.total;
    const move = fresh && !reducedMotion();
    const won = champs.length > 1 ? tr(`${names} 并列冠军！`, `${names} share the crown!`) : tr(`${names} 是今晚的冠军！`, `${names} wins the night!`);
    // 皇冠落下来以前先不说是谁
    const head = h('h2', { id: 'winTitle', text: move ? tr('今晚的冠军是……', 'And the champion is…') : won });
    // 中间是冠军，左边第二、右边第三，再往两边排
    const order: Standing[] = [];
    list.forEach((s, i) => (i % 2 ? order.unshift(s) : order.push(s)));
    const height = (s: Standing): number => (s.place === 1 ? 3 : s.place === 2 ? 2 : s.place === 3 ? 1 : 0);
    const stand = (s: Standing): HTMLElement => {
      const champ = s.place === 1;
      // 冠军摘了帽子等皇冠
      const who = avatar(champ ? { ...s.row.look, hat: 'none' } : bare(s.row.look), s.row.color, champ ? 220 : 170, 'ava', height(s) ? 'cheer' : 'stand');
      return h(
        'li',
        { class: `spot p${Math.min(4, s.place)}${s.row.key === m.me ? ' me' : ''}`, style: `--i:${list.indexOf(s)}` },
        champ ? rays() : null,
        h('div', { class: 'who' }, h('span', { class: 'bob' }, who, champ ? crown() : null), champ && move ? h('span', { class: 'tongs' }, chopstick(), chopstick()) : null),
        h('div', { class: 'stack' }, ...Array.from({ length: height(s) }, () => steamer()), height(s) ? h('b', { class: 'no', text: String(s.place) }) : null),
        h('span', { class: 'nm', text: s.row.name }),
      );
    };
    const bits = ['#ff7d6e', '#ffd23f', '#8fdc92', '#6cc4f6', '#c5a6ff', '#fff6e6'];
    const paper = move
      ? h('div', { class: 'paper', aria: { hidden: 'true' } }, ...Array.from({ length: 36 }, (_, k) => h('i', { style: `left:${(k * 37) % 100}%;background:${bits[k % bits.length]};--d:${((k * 53) % 100) / 60}s;--s:${2.2 + ((k * 29) % 100) / 70}s;--r:${(k * 71) % 360}deg` })))
      : null;
    const rows = list.map((s, i) =>
      h(
        'li',
        { class: s.row.key === m.me ? 'me' : '', style: `--i:${i}` },
        h('span', { class: 'rk', text: String(s.place) }),
        avatar(bare(s.row.look), s.row.color, 46),
        h('span', { class: 'who' }, h('b', { text: s.row.name }), s.row.award ? h('small', {}, pickLang(awardName(s.row.award)), h('i', { text: ` · ${pickLang(awardNote(s.row.award))}` })) : h('small', {}, tr('今晚的冠军', 'Champion'), tied ? h('i', { text: tr(' · 同分，压轴局赢的', ' · tied, won the finale') }) : null)),
        h('span', { class: 'pts' }, h('b', { text: String(s.total) }), tr(' 分', '')),
      ),
    );
    el.replaceChildren(
      h(
        'div',
        { class: `pt fin${move ? ' show' : ''}` },
        h('header', {}, h('p', { class: 'res-level', text: tr('派对夜 · 五局打完', 'Party Night · five rounds') }), head),
        h('div', { class: 'hall', aria: { hidden: 'true' } }, h('ol', { class: 'spots', data: { n: String(order.length) } }, ...order.map(stand)), paper),
        h(
          'div',
          { class: 'pt-side' },
          h('div', { class: 'res-side' }, h('ol', { id: 'partyRank' }, ...rows)),
          v.gift ? h('p', { class: 'lead gift' }, envelope(true), h('span', { text: tr(`五局打完，扭蛋机多了 ${v.gift} 个红包，够扭一次`, `Night complete: ${v.gift} envelopes for the prize machine, enough for a spin`) })) : null,
          h(
            'div',
            { class: 'res-keys' },
            act.card ? key('cardBtn', 'key sun big', [icon('camera'), tr('晒一下', 'Show it off')], act.card) : key('againBtn', 'key sun big', [icon('redo'), tr('再来一晚', 'Another night')], act.again),
            h('div', { class: 'res-two' }, act.card ? key('againBtn', 'key', [icon('redo'), tr('再来一晚', 'Another night')], act.again) : null, lobbyKey()),
          ),
        ),
      ),
    );
    if (move) {
      // 皇冠落到头上那一下（party.css 的 crown-drop）
      busy = true;
      at(1650, () => {
        busy = false;
        head.textContent = won;
        head.classList.add('said');
        sfx.crowned();
      });
    }
  };

  return {
    set(m, fresh) {
      const again = model !== null;
      const v = m.v;
      const same = again && model?.v.at === v.at;
      model = m;
      // 正在爬、皇冠正在落：来了新数（谁掉线了、改名字了）先记着，画着的不打断
      if (same && busy) {
        pending = true;
        return;
      }
      if (!same) stop();
      if (v.at >= v.rounds.length && ((!fresh && !same) || shown === 'podium')) return podium(m, false);
      board(m, fresh && !same);
    },
    clear() {
      stop();
      model = null;
      shown = null;
    },
  };
}
