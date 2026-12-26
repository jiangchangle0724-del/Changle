/**
 * 红包扭蛋机、成就单子、每日一关的排行（3.0 从三个对话框换成纸，内容照旧）。
 */
import { ACHIEVEMENTS, type AchvId } from '../achievements';
import { sfx } from '../audio/sfx';
import { clock, type Board, type BoardEntry } from '../daily';
import { pickLang, tr } from '../i18n';
import { DEFAULT_LOOK, GACHA, LOOK_NAMES, type GachaId } from '../look';
import { bare, crowned } from '../today';
import { tint } from './chase';
import { avatar, h, reducedMotion } from './dom';
import { envelope } from './glyphs';
import { icon } from './icons';
import { pic } from './pics';
import { openSheet, type Sheet } from './sheet';

/** 「帽子 · 财神帽」。 */
export function prizeName(id: GachaId): string {
  const g = GACHA.find((x) => x.id === id) ?? GACHA[0];
  const names = LOOK_NAMES[g.key] as Record<string, { zh: string; en: string }>;
  return `${pickLang(LOOK_NAMES.label[g.key])} · ${pickLang(names[id])}`;
}

export interface MachineOptions {
  coins: () => number;
  price: number;
  got: () => readonly GachaId[];
  /** 画一样奖品（戴在默认的糯米团上）。 */
  preview: (id: GachaId, px: number) => HTMLElement;
  /** 扭一个：扭到了返回是哪样，扭不了返回 null。 */
  pull: () => GachaId | null;
  /** 扭出来那一下（响一声）。 */
  won?: () => void;
  /** 扭到的戴上。 */
  wear?: (id: GachaId) => void;
  onClose: () => void;
}

/** 扭蛋机。spin()：别的手机按了，这台上扭给大家看。 */
export function openMachine(o: MachineOptions): Sheet & { spin(): void; reveal(id: GachaId): void; busy(): boolean } {
  let busy = false;
  let won: GachaId | null = null;
  const caps = [
    ['8%', '52%', '#ff6f61'],
    ['33%', '60%', '#ffd23f'],
    ['60%', '53%', '#7fd0f7'],
    ['20%', '26%', '#8fdc92'],
    ['47%', '30%', '#c3a9f5'],
    ['68%', '24%', '#f7a8c4'],
    ['38%', '4%', '#ffd23f'],
  ] as const;
  const sheet = openSheet({
    title: () => tr('红包扭蛋机', 'Prize machine'),
    class: 'prizes',
    width: '820px',
    onClose: o.onClose,
    body: () => {
      const got = new Set(o.got());
      const coins = o.coins();
      const left = GACHA.length - got.size;
      const can = left > 0 && coins >= o.price && !busy;
      const machine = h(
        'div',
        { class: 'machine', aria: { hidden: 'true' } },
        h('div', { class: 'dome' }, ...caps.map(([x, y, c]) => h('i', { class: 'cap', style: `--x:${x};--y:${y};--c:${c}` }))),
        h('div', { class: 'base' }, h('i', { class: 'knob' }), h('i', { class: 'slot' })),
        h('i', { class: 'ball' }),
      );
      const prize = won
        ? h('div', { class: 'prize', role: 'status' }, o.preview(won, 130), h('b', { text: tr(`扭到了：${prizeName(won)}`, `You got: ${prizeName(won)}`) }), h('small', { text: tr('这台设备上玩的人，换装时都能选了', 'Everyone playing here can wear it now') }), o.wear ? h('button', { class: 'key small mint', click: () => (sfx.tick(), won && o.wear?.(won), sheet.close()) }, icon('shirt'), tr('马上戴上', 'Wear it')) : null)
        : null;
      const go = h(
        'button',
        { class: 'key sun', id: 'gachaPull', disabled: !can, click: spin },
        envelope(true),
        left === 0 ? tr('全扭到了', 'You have them all') : coins >= o.price ? tr(`扭一个（${o.price} 个红包）`, `Spin (${o.price} envelopes)`) : tr(`还差 ${o.price - coins} 个红包`, `${o.price - coins} more envelopes`),
      );
      return h(
        'div',
        { class: 'gmain' },
        h('div', { class: 'gleft' }, won && !busy ? prize : machine, h('p', { class: 'gline' }, envelope(true), h('b', { text: String(coins) }), h('span', { text: tr('闯关时捡的红包就是钱', 'Red envelopes you find in levels are the coins') })), go),
        h(
          'ul',
          { class: 'gprizes' },
          ...GACHA.map((g) => {
            const has = got.has(g.id);
            return h('li', { class: has ? 'gp got' : 'gp' }, has ? o.preview(g.id, 64) : h('span', { class: 'q', text: '?' }), h('small', { text: has ? pickLang((LOOK_NAMES[g.key] as Record<string, { zh: string; en: string }>)[g.id]) : pickLang(LOOK_NAMES.label[g.key]) }));
          }),
        ),
      );
    },
  });
  function spin(): void {
    if (busy) return;
    const id = o.pull();
    if (id) reveal(id);
  }
  /** 扭到了 id：机器转一转，掉出来。 */
  function reveal(id: GachaId): void {
    if (busy) return;
    busy = true;
    won = null;
    sheet.redraw();
    const m = sheet.el.querySelector('.machine');
    const show = (): void => {
      busy = false;
      won = id;
      o.won?.();
      sheet.redraw();
    };
    if (reducedMotion() || !m) {
      show();
      return;
    }
    for (let k = 0; k < 6; k++) setTimeout(() => sfx.tick(), k * 150);
    m.classList.add('spin');
    setTimeout(() => {
      m.classList.remove('spin');
      m.classList.add('drop');
      setTimeout(show, 620);
    }, 900);
  }
  return Object.assign(sheet, { spin, reveal, busy: () => busy });
}

/** 成就：拿到的在前面、有颜色，没拿到的写怎么拿。 */
export function openTrophies(have: () => ReadonlySet<AchvId>, onClose: () => void): Sheet {
  return openSheet({
    title: () => tr(`成就 ${have().size} / ${ACHIEVEMENTS.length}`, `Awards ${have().size} / ${ACHIEVEMENTS.length}`),
    class: 'trophy-sheet',
    width: '820px',
    onClose,
    body: () => {
      const got = have();
      const list = [...ACHIEVEMENTS].sort((a, b) => Number(got.has(b.id)) - Number(got.has(a.id)));
      return h(
        'ul',
        { class: 'achv-list', id: 'achvList' },
        ...list.map((a) => {
          const on = got.has(a.id);
          return h(
            'li',
            { class: on ? 'achv got' : 'achv' },
            h('span', { class: 'medal', aria: { hidden: 'true' } }, pic(a.icon)),
            h('span', { class: 'tx' }, h('b', { text: tr(a.zh, a.en) }), h('small', { text: tr(a.howZh, a.howEn) })),
            on ? h('span', { class: 'ok', role: 'img', label: tr('拿到了', 'Unlocked') }, icon('check')) : null,
          );
        }),
      );
    },
  });
}

/** 今天的排行：单人榜、多人榜。board 是正在拿、拿不到、拿到了。 */
export function openBoard(title: () => string, board: () => Board | 'loading' | 'failed', onClose: () => void): Sheet {
  const one = (b: Board, side: 'solo' | 'multi'): HTMLElement => {
    const list: BoardEntry[] = b[side];
    const mine = b.mine[side];
    return h(
      'section',
      {},
      h('h3', { text: side === 'solo' ? tr(`单人榜 · ${b.count.solo} 人`, `Solo · ${b.count.solo}`) : tr(`多人榜 · ${b.count.multi} 队`, `Teams · ${b.count.multi}`) }),
      list.length
        ? h(
            'ol',
            { class: side === 'solo' ? 'faces' : '' },
            ...list.map((e, i) =>
              h(
                'li',
                { class: e.me ? 'me' : '' },
                h('span', { class: 'rank', text: String(i + 1) }),
                // 单人榜有头像，第一名戴皇冠（12-24；以前交的没有样子，画个平常的）
                side === 'solo' ? h('span', { class: 'face' }, avatar(i ? bare(e.look ?? DEFAULT_LOOK) : crowned(e.look ?? DEFAULT_LOOK), tint(e.names[0] ?? ''), 44)) : null,
                h('span', { class: 'who', text: e.names.join(tr('、', ', ')) }),
                h('span', { class: 'time', text: e.seconds < 60 ? tr(`${clock(e.seconds)} 秒`, `${clock(e.seconds)} s`) : clock(e.seconds) }),
                h('span', { class: 'n', text: [side === 'multi' ? tr(`${e.players} 人`, `${e.players} players`) : '', tr(`摔 ${e.falls} 次`, `${e.falls} ${e.falls === 1 ? 'fall' : 'falls'}`), e.assist ? tr('长辈小孩模式', 'Easy hands') : ''].filter(Boolean).join(' · ') }),
              ),
            ),
          )
        : h('p', { class: 'bnote', text: side === 'solo' ? tr('还没人上榜，到顶就是第一名', 'Nobody yet. Reach the top and #1 is yours') : tr('还没人上榜，第一个就是你们', 'Nobody yet. Be the first') }),
      mine !== null && mine > list.length ? h('p', { class: 'bnote', text: tr(`这台设备今天排第 ${mine}`, `This screen is #${mine} today`) }) : null,
    );
  };
  return openSheet({
    title,
    class: 'board',
    width: '760px',
    onClose,
    body: () => {
      const b = board();
      if (b === 'loading') return h('p', { class: 'bnote', text: tr('正在拿排行榜…', 'Loading the board…') });
      if (b === 'failed') return h('p', { class: 'bnote', text: tr('排行榜打不开（网不好），等会儿再试', 'Could not load the board (connection). Try again in a bit') });
      return h('div', { class: 'boards' }, one(b, 'solo'), one(b, 'multi'), h('p', { class: 'bnote wide', text: tr('单人榜第一名的影子，会陪今天后来的人一起爬。半夜 12 点（温哥华）换新的一关。', "Today's solo #1 leaves a shadow for everyone to race. A new level at midnight, Vancouver time.") }));
    },
  });
}
