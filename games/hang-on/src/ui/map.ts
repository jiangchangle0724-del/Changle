/**
 * 关卡地图（3.0）：点大厅的关卡卡片打开。最上面单人还是多人、玩法、难度，下面这一串的每一关一张真画面，点哪关就是哪关。
 * 以前只能按 ‹ › 一关一关翻。列表是主机算好发来的（Menu.list），所以加入的手机、电视局的手柄上看到的一样，也都能选。
 */
import { sfx } from '../audio/sfx';
import { pickLang, tr } from '../i18n';
import { modeHint, modeLabel, sideName, tierName } from '../mode-text';
import type { Menu, PadCmd } from '../net/protocol';
import type { GameMode } from '../physics/world';
import { minPlayers, SIDES, TIERS } from '../sides';
import { h } from './dom';
import { icon, type IconName } from './icons';
import { nightArt } from './party-art';
import { openSheet, type Sheet } from './sheet';
import { shot } from './shots';
import { starsRow } from './home';
import { dailyLead } from './today';

const MODE_ICON: Record<GameMode, IconName> = { climb: 'climb', team: 'users', race: 'run', last: 'hand', gold: 'coins', rain: 'gift' };

function seg<T>(label: string, list: readonly T[], now: T, text: (v: T) => string, pick: (v: T) => void, id: string, ic?: (v: T) => IconName): HTMLElement {
  return h(
    'div',
    { class: 'seg', id, role: 'radiogroup', label },
    ...list.map((v) =>
      h(
        'button',
        {
          role: 'radio',
          aria: { checked: String(v === now) },
          click: () => {
            sfx.tick();
            pick(v);
          },
        },
        ic ? icon(ic(v)) : null,
        text(v),
      ),
    ),
  );
}

/** 去编辑器自己做一关。房间里还有别人的时候开新的一页，不把大家扔下。 */
function own(href: string, others: boolean): HTMLElement {
  const a = h('a', { class: 'key small make', id: 'makeBtn', href }, icon('hammer'), tr('自己做一关', 'Make your own'));
  if (others) {
    a.target = '_blank';
    a.rel = 'noopener';
  }
  return a;
}

/** make：去编辑器自己做一关的地址（房主这台设备上才有）。 */
export function openMap(get: () => Menu, cmd: (c: PadCmd) => void, onClose: () => void, make?: string): Sheet {
  return openSheet({
    title: () => tr('选一关', 'Pick a level'),
    class: 'map',
    width: '1080px',
    onClose,
    extra: () => seg(tr('单人还是多人', 'Solo or multiplayer'), SIDES, get().side, sideName, (side) => cmd({ do: 'side', side }), 'sides'),
    body: (close) => {
      const m = get();
      const special = !!(m.daily?.on || m.custom?.on || m.party?.on);
      const tierNow = special ? null : m.holiday ? 'holiday' : m.tier;
      const tiers: (0 | 1 | 2 | 'holiday')[] = [...TIERS, ...(m.mode === 'climb' && m.holiday !== undefined ? (['holiday'] as const) : [])];
      const list = m.list ?? [];
      const got = list.reduce((n, l) => n + [...(l.stars ?? '')].filter((c) => c === '★').length, 0);
      const all = list.reduce((n, l) => n + (l.stars?.length ?? 0), 0);
      // 节日关、今天的每日一关、带来的自制关：排在格子最前面，颜色不一样
      const today = (ic: IconName, cls: string, id: string, what: string, name: string, level: string, world: string, on: boolean, c: PadCmd): HTMLElement => {
        const pic = cls === 'night' ? nightArt() : shot(level, world);
        pic.append(h('span', { class: 'num today' }, icon(ic)));
        if (on) pic.append(h('span', { class: 'picked' }, icon('check')));
        return h(
          'button',
          {
            class: `cell ${cls}${on ? ' on' : ''}`,
            id,
            aria: { pressed: String(on) },
            click: () => {
              sfx.tick();
              if (!on) cmd(c);
              close();
            },
          },
          pic,
          h('span', { class: 'nm', text: name }),
          h('span', { class: 'sub' }, h('i', { class: 'long', text: what })),
        );
      };
      const cards = list.map((l, i) => {
        const on = l.id === m.level.id;
        const pic = shot(l.id, l.world);
        // 节日关不编号，后面的号往前挪一个（和大厅写的一样）
        const n = i + 1 - (list[0]?.fest ? 1 : 0);
        if (!l.fest && !special) pic.append(h('span', { class: 'num', text: String(n) }));
        if (l.fest) pic.append(h('span', { class: 'num fest' }, icon('party')));
        if (on) pic.append(h('span', { class: 'picked' }, icon('check')));
        return h(
          'button',
          {
            class: on ? 'cell on' : 'cell',
            data: { level: l.id },
            aria: { pressed: String(on) },
            click: () => {
              sfx.tick();
              if (!on) cmd({ do: 'pick', id: l.id });
              close();
            },
          },
          pic,
          h('span', { class: 'nm', text: pickLang(l.name) }),
          h('span', { class: 'sub' }, starsRow(l.stars), l.long ? h('i', { class: 'long', text: tr('长关', 'Long') }) : null),
        );
      });
      const specials = [
        // 派对夜（12-23）：两个人以上才有得比
        m.party && m.side === 'multi' ? today('crown', 'night', 'mapParty', tr('一晚五局 · 颁冠军', 'Five rounds, one crown'), tr('派对夜', 'Party Night'), 'party', 'table', m.party.on, { do: 'party', on: true }) : null,
        m.fest ? today('party', 'fest', 'festBtn', tr('这几天才有', 'Holiday special'), pickLang(m.fest.name), `fest-${m.fest.id}`, m.fest.id, m.fest.on, { do: 'fest' }) : null,
        m.daily ? today('calendar', 'daily', 'mapDaily', m.side === 'solo' ? dailyLead(m.daily.lead) : tr('每日一关 · 有排行', 'Daily · with a board'), pickLang(m.daily.name), m.daily.id, m.daily.world, m.daily.on, { do: 'daily' }) : null,
        m.custom ? today('hammer', 'custom', 'customBtn', tr('自制关', 'Custom level'), pickLang(m.custom.name), 'custom', 'table', m.custom.on, { do: 'custom' }) : null,
      ].filter((x): x is HTMLElement => !!x);
      return [
        m.side === 'multi'
          ? h(
              'div',
              { class: 'map-row' },
              seg(tr('玩法', 'Mode'), m.modes, special ? (null as unknown as GameMode) : m.mode, (x) => modeLabel(x, m.side), (mode) => cmd({ do: 'mode', mode }), 'modes', (x) => MODE_ICON[x]),
              m.mode === 'race' ? seg(tr('怎么分', 'Teams'), [false, true], m.teams, (x) => (x ? tr('甜队对咸队', 'Sweet vs Savory') : tr('各跑各的', 'Free for all')), (on) => cmd({ do: 'teams', on }), 'teams') : null,
            )
          : null,
        m.side === 'multi' ? h('p', { class: 'map-hint', text: m.party?.on ? tr('派对夜：接红包、坐不住、一起闯关、抢元宝、比谁先，每局记分，最后颁冠军', 'Party Night: envelopes, last one hanging, a climb together, the gold and a race. Every round scores') : `${modeHint(m.mode, m.teams)}${minPlayers(m.side, m.mode) > m.players ? tr(`（要 ${minPlayers(m.side, m.mode)} 个人）`, ` (needs ${minPlayers(m.side, m.mode)} players)`) : ''}` }) : null,
        h(
          'div',
          { class: 'map-row' },
          m.tiered
            ? seg(tr('难度', 'Difficulty'), tiers, tierNow as (typeof tiers)[number], (t) => (t === 'holiday' ? tr('节日', 'Holiday') : tierName(t)), (t) => cmd(t === 'holiday' ? { do: 'holiday' } : { do: 'tier', tier: t }), 'tiers')
            : null,
          make ? own(make, m.players > 1) : null,
          all ? h('span', { class: 'map-stars' }, starsRow('★'), h('b', { text: `${got} / ${all}` })) : null,
        ),
        m.list
          ? h('div', { class: 'cells', id: 'mapCells' }, ...specials, ...cards)
          : h('p', { class: 'map-none', text: tr('房主的页面是旧的，请他刷新一下。', "The host's page is out of date. Ask them to refresh.") }),
        m.list && !cards.length ? h('p', { class: 'map-none', text: tr('这个人数在这一档没有关，换个难度试试。', 'No levels here for this many players. Try another difficulty.') }) : null,
      ];
    },
  });
}
