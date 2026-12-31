/**
 * 大厅（3.0，12-22）：房主的手机、加入的手机、电视、电视局的手柄都是这一块，照同一份菜单（Menu）画，按了发同一套命令（PadCmd）。
 * 以前大厅是一张表：人数、玩法、难度、关卡、六个座位、十几个键。现在打开就能玩：一张关卡卡片、一个大「开始」，
 * 要换别的点卡片进地图（map.ts），邀请、换装、扭蛋、设置各是一张纸。
 */
import './home.css';
import { getLang, onLang, pickLang, tr } from '../i18n';
import type { ItemId } from '../items';
import { itemName } from '../item-text';
import type { Look } from '../look';
import { modeLabel, tierName } from '../mode-text';
import type { Menu, MenuPerson, PadCmd } from '../net/protocol';
import { MAX_SEATS } from '../net/protocol';
import { sfx } from '../audio/sfx';
import { avatar, h } from './dom';
import { localBox } from './frame';
import { itemArt, star } from './glyphs';
import { icon, type IconName } from './icons';
import { mountLogo } from './logo';
import { leaders } from '../party';
import type { Strip } from '../host/today';
import { chaseCard } from './chase';
import { plates } from './party';
import { nightArt } from './party-art';
import { shot, shotUrl } from './shots';
import { tableName, type TableWay } from './table-key';
import { todayCard, todayStrip } from './today';

export type HomeKind = 'host' | 'join' | 'pad' | 'tv';
export interface HomeModel {
  menu: Menu;
  /** 大厅里的人，自己排第一个（电视没有自己）。 */
  people: (MenuPerson & { me?: boolean })[];
  /** 这台设备上玩的人带的道具（这个玩法没有道具就不写）。 */
  item?: ItemId;
  code: string;
  /** 二维码（电视上一直挂着）。 */
  qr?: string;
  url?: string;
  audience: number;
  /** 和房间断了（正在重连）；host：是房主那边断了。 */
  offline?: boolean | 'host';
  /** 还在准备（重摆场地、刚打开）。 */
  busy?: boolean;
  /** 电视上：键盘能不能加入、加入了没有。 */
  keyboard?: boolean;
  /** 这是一台有鼠标、多半也有键盘的电脑：还没人来的时候，大键就是「用键盘玩」。 */
  keys?: boolean;
  /** 平板这样的触屏大屏：还没人来的时候，大键就是「就在这台上玩」（换成手机那种玩法，摇杆在屏幕上）。 */
  here?: boolean;
  /** 手机锁着竖屏、画面自己转过来了（rotate.ts）：给一个转回去的键。 */
  turned?: boolean;
  /** 来追我（12-24）：自己发出去的影子有人追过了，一句话说是谁、追上没有。 */
  news?: { text: string; look: Look };
  /** 追今天的第一名（12-24）：一个人在平常的大厅里，卡片上面一条说今天的每日一关：第一名是谁、被谁抢走了。 */
  strip?: Strip;
  /** 大屏还没出声（12-30）：开始键下面写一句去点一下它，说法和站里别的游戏一样。 */
  silent?: boolean;
}
export interface HomeActions {
  start(): void;
  cmd(c: PadCmd): void;
  map(): void;
  invite(): void;
  wardrobe(tab?: 'item'): void;
  gacha(): void;
  trophies(): void;
  settings(): void;
  daily(): void;
  /** 手指在场景上：往那儿伸手；null 是放开了。 */
  reach(at: { x: number; y: number } | null): void;
  keyboard?(): void;
  here?(): void;
  turn?(): void;
  /** 来追我（12-24）：看谁追过；不追了，自己玩；看有人来追过的那一条。 */
  chase?: { board(): void; leave(): void; news(): void };
  /** 去首页（主机页：房间跟着关，别人的手机马上知道）；不写就是直接走，别人接着玩。 */
  away?(): void;
  /** 联机桌：回到桌上。ends：大家一起回、这局结束（大屏、桌子主人的手机），要按两下。 */
  table?: TableWay;
}
export interface Home {
  readonly el: HTMLElement;
  /** 表情键（表情那一排挂在它上面）。 */
  readonly chat: HTMLButtonElement;
  /** 人该站在画面的哪一块（镜头照它摆）；大厅没显示时是 null。 */
  scene(): { left: number; top: number; width: number; height: number } | null;
  set(m: HomeModel | null): void;
}

/** 开始键上写什么、按了做什么。人数不对的时候不是一个灰键，而是告诉人差什么、一按就去办。 */
export function startOf(m: Menu, o: { offline?: boolean | 'host'; busy?: boolean; tv?: boolean; keys?: boolean; here?: boolean } = {}): { text: string; act: 'start' | 'invite' | 'multi' | 'keys' | 'here' | null; ic: IconName | null } {
  if (o.offline) return { text: o.offline === 'host' ? tr('等房主回来…', 'Waiting for the host…') : tr('正在重连…', 'Reconnecting…'), act: null, ic: null };
  if (m.side === 'solo' && m.players > 1) return { text: tr('人多了，换成多人', 'Switch to Multiplayer'), act: 'multi', ic: 'users' };
  if (m.players < m.min) {
    if (o.keys && !m.players) return { text: tr('用键盘玩', 'Play with the keyboard'), act: 'keys', ic: 'keyboard' };
    if (o.here && !m.players) return { text: tr('就在这台上玩', 'Play on this screen'), act: 'here', ic: 'play' };
    if (o.tv && !m.players) return { text: tr('等人扫码进来', 'Waiting for players'), act: null, ic: null };
    const k = m.min - m.players;
    return { text: tr(`还差 ${k} 个人`, `${k} more to start`), act: 'invite', ic: 'invite' };
  }
  // 派对夜：第一局「开始派对」，打到一半回来的「接着打」
  if (m.party?.on) return { text: m.party.at ? tr('接着打', 'Carry on') : tr('开始派对', "Let's go"), act: m.canStart && !o.busy ? 'start' : null, ic: 'play' };
  if (m.list && !m.list.length) return { text: tr('这个人数没有关', 'No levels for this many'), act: null, ic: null };
  // 来追我：链接带来的影子在等
  if (m.chase && !m.chase.own) return { text: tr('开始追', 'Chase'), act: m.canStart && !o.busy ? 'start' : null, ic: 'run' };
  // 每日一关：第一名（别人）在旁边等
  if (m.daily?.on && m.daily.today?.top && !m.daily.today.top.me) return { text: tr('开始追', 'Chase'), act: m.canStart && !o.busy ? 'start' : null, ic: 'run' };
  return { text: tr('开始', 'Start'), act: m.canStart && !o.busy ? 'start' : null, ic: 'play' };
}

/** 「单人闯关 · 简单」。 */
export function whatText(m: Menu): string {
  if (m.party?.on) return tr('派对夜', 'Party Night');
  if (m.daily?.on) return tr('每日一关 · 今天大家同一关', 'Daily level · same one for everyone');
  if (m.custom?.on) return tr('自制关', 'Custom level');
  const mode = m.mode === 'climb' && m.side === 'solo' ? tr('单人闯关', 'Solo climb') : modeLabel(m.mode, m.side);
  const teams = m.mode === 'race' ? (m.teams ? tr(' · 甜咸两队', ' · two teams') : '') : '';
  return `${mode}${teams}${m.holiday ? tr(' · 节日', ' · Holiday') : m.tiered ? ` · ${tierName(m.tier)}` : ''}`;
}

export function starsRow(line: string | undefined): HTMLElement | null {
  if (!line) return null;
  const on = [...line].filter((c) => c === '★').length;
  return h('span', { class: 'stars', role: 'img', label: tr(`${on} 颗星，一共 ${line.length} 颗`, `${on} of ${line.length} stars`) }, ...[...line].map((c) => star(c === '★')));
}

export function mountHome(parent: HTMLElement, kind: HomeKind, act: HomeActions): Home {
  const tick = (fn: () => void) => (): void => {
    sfx.tick();
    fn();
  };
  const tool = (ic: IconName | null, fn: () => void, id: string): HTMLButtonElement => h('button', { class: 'tool', id, click: tick(fn) }, h('span', { class: 'disc' }, ic ? icon(ic) : null), h('span', { class: 'lb' }));

  const logo = mountLogo();

  const daily = tool('calendar', act.daily, 'dailyBtn');
  const gacha = tool('gift', act.gacha, 'gachaBtn');
  const trophies = tool('trophy', act.trophies, 'achvBtn');
  const settings = tool('gear', act.settings, 'settingsBtn');
  const turn = tool('phone', () => act.turn?.(), 'turnBtn');
  const label = (b: HTMLButtonElement, text: string, more = ''): void => {
    (b.querySelector('.lb') as HTMLElement).textContent = text;
    b.setAttribute('aria-label', more || text);
  };
  // 回大厅：changle.ca 的首页，和站里每个游戏、每个工具左上角的是同一个（site/src/ui/HallButton.tsx，Steve 2026-12-22）。
  // 从一张桌子来的，这里是「回桌上」。房间里还有别人的时候，第一下只变红，免得一碰就把大家丢下
  const hall = tool('home', () => goHome(), 'hallBtn');
  hall.hidden = !!act.table;
  let sure: ReturnType<typeof setTimeout> | null = null;
  const goHome = (): void => {
    if (sure || (last?.people.length ?? 0) < (kind === 'tv' ? 1 : 2)) return act.away ? act.away() : location.assign('/');
    hall.classList.add('armed');
    label(hall, tr('再按一下', 'Tap again'));
    sure = setTimeout(() => {
      sure = null;
      hall.classList.remove('armed');
      label(hall, tr('大厅', 'Home'), tr('回大厅', "Back to changle.ca's home page"));
    }, 3000);
  };
  // 回到桌上：大屏、桌子主人的手机按了是大家一起回（12-26），第一下只变红
  const back = tool('exit', () => leave(), 'tableBtn');
  back.hidden = !act.table;
  let armed: ReturnType<typeof setTimeout> | null = null;
  const leave = (): void => {
    if (!act.table) return;
    if (!act.table.ends || armed) return act.table.go();
    back.classList.add('armed');
    label(back, tr('再按一下', 'Tap again'), tr('再按一下，大家一起回', 'Tap again to take everyone'));
    armed = setTimeout(() => {
      armed = null;
      back.classList.remove('armed');
      label(back, tr('回桌上', 'Table'), tableName(true));
    }, 3000);
  };
  const tools = h('nav', { class: 'tools' }, hall, back, turn, daily, gacha, ...(kind === 'tv' ? [] : [trophies]), settings);

  const scene = h('div', { class: 'scene', aria: { hidden: 'true' } });
  let finger: number | null = null;
  scene.addEventListener('pointerdown', (e) => {
    finger = e.pointerId;
    try {
      scene.setPointerCapture(e.pointerId);
    } catch {
      // 手指已经抬起来了：抓不住就算了
    }
    act.reach({ x: e.clientX, y: e.clientY });
  });
  scene.addEventListener('pointermove', (e) => {
    if (e.pointerId === finger) act.reach({ x: e.clientX, y: e.clientY });
  });
  const lift = (e: PointerEvent): void => {
    if (e.pointerId !== finger) return;
    finger = null;
    act.reach(null);
  };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) scene.addEventListener(t, lift);

  // 自己、道具、别的人、邀请
  const me = tool(null, () => act.wardrobe(), 'meBtn');
  const bag = tool(null, () => act.wardrobe('item'), 'itemBtn');
  const chat = tool('smiley', () => undefined, 'chatBtn');
  const seats = h('div', { class: 'seats', id: 'seats' });
  const invite = h('button', { class: 'key', id: 'inviteBtn', click: tick(act.invite) });
  const kb = h('button', { class: 'key small', id: 'kbBtn', hidden: true, click: tick(() => act.keyboard?.()) });
  const crew = h('div', { class: 'crew' }, seats, invite);
  const party = h('div', { class: 'party' }, ...(kind === 'tv' ? [] : [me, bag, chat]), crew);

  // 关卡卡片、开始
  const prev = h('button', { class: 'disc', id: 'levelPrev', click: tick(() => act.cmd({ do: 'level', d: -1 })) }, icon('left'));
  const next = h('button', { class: 'disc', id: 'levelNext', click: tick(() => act.cmd({ do: 'level', d: 1 })) }, icon('right'));
  const card = h('button', { class: 'level-card', id: 'levelCard', click: tick(() => (last?.menu.chase && act.chase ? act.chase.board() : last?.menu.daily?.today ? act.daily() : act.map())) });
  const start = h('button', { class: 'key sun big', id: 'startBtn' });
  let startAct: ReturnType<typeof startOf>['act'] = null;
  start.addEventListener('click', () => {
    sfx.tick();
    if (startAct === 'start') act.start();
    else if (startAct === 'invite') act.invite();
    else if (startAct === 'multi') act.cmd({ do: 'side', side: 'multi' });
    else if (startAct === 'keys') act.keyboard?.();
    else if (startAct === 'here') act.here?.();
  });
  // 派对夜（12-23）：两个人以上，「开始」旁边多一个键；选上了它变成「单关玩」，打到一半的要按两下（这一晚的分就不要了）
  const night = h('button', { class: 'key night', id: 'partyBtn', hidden: true });
  let dropArmed: ReturnType<typeof setTimeout> | null = null;
  const drawNight = (): void => {
    const v = last?.menu.party;
    night.classList.toggle('armed', !!dropArmed);
    night.classList.toggle('off', !!v?.on);
    // 打到一半去玩了别的：这个键是回来接着打
    night.replaceChildren(icon(dropArmed ? 'x' : v?.on ? 'undo' : 'crown'), h('span', { text: dropArmed ? tr('再按一下', 'Tap again') : v?.on ? (v.at ? tr('不打了', 'Give up') : tr('单关玩', 'One level')) : v?.at ? tr('接着派对', 'Resume') : tr('派对夜', 'Party') }));
    night.setAttribute('aria-label', dropArmed ? tr('再按一下，这一晚的分就不要了', 'Tap again to drop tonight’s scores') : v?.on ? (v.at ? tr('不打了，这一晚的分不要了', 'Give up tonight’s party') : tr('单关玩：不玩派对夜', 'One level: leave Party Night')) : v?.at ? tr(`接着派对，打到第 ${v.at + 1} 局了`, `Resume the party at round ${v.at + 1}`) : tr('派对夜：一晚五局，最后颁冠军', 'Party Night: five rounds, one champion'));
  };
  night.addEventListener('click', () => {
    sfx.tick();
    const v = last?.menu.party;
    if (!v) return;
    if (v.on && v.at && !dropArmed) {
      dropArmed = setTimeout(() => {
        dropArmed = null;
        drawNight();
      }, 3000);
      return drawNight();
    }
    if (dropArmed) clearTimeout(dropArmed);
    dropArmed = null;
    act.cmd({ do: 'party', on: !v.on });
  });
  // 来追我（12-24）：不想追的人有一个看得见的出口
  const leaveChase = h('button', { class: 'key night off', id: 'chaseLeave', hidden: true, click: tick(() => (last?.menu.chase ? act.chase?.leave() : act.cmd({ do: 'daily', on: false }))) });
  const news = h('button', { class: 'chase-news', id: 'chaseNews', hidden: true, click: tick(() => act.chase?.news()) });
  // 今天的每日一关（12-24）：有人来追过的那一条在的时候先让它
  const strip = h('button', { class: 'chase-news today-news', id: 'todayStrip', hidden: true, click: tick(act.daily) });
  const go = h('div', { class: 'go' }, night, leaveChase, start);
  const why = h('p', { class: 'why', id: 'lobbyLine' });
  const deck = h('div', { class: 'deck' }, news, strip, h('div', { class: 'level-row' }, prev, card, next), go, why, ...(kind === 'tv' ? [kb] : []));

  // 电视：一直挂着的扫码那一块
  const qr = h('div', { class: 'qr', id: 'qr', role: 'img' });
  const tiles = h('span', { class: 'code-tiles' });
  const joinHead = h('b');
  const joinUrl = h('span', { class: 'url', id: 'joinUrl' });
  const join = kind === 'tv' ? h('aside', { class: 'joinbox' }, qr, joinHead, tiles, joinUrl) : null;
  // 电视：人站在场景里，名字在头上，不用再排一排头像
  const el = h('section', { class: `home ${kind} enter`, id: 'home', hidden: true }, logo.el, tools, scene, ...(join ? [join] : [party]), deck);
  parent.append(el);

  let last: HomeModel | null = null;
  const was: Record<string, string> = {};
  /** 这一块的数变了才重画。 */
  const when = (key: string, v: unknown, draw: () => void): void => {
    const s = JSON.stringify([getLang(), v]);
    if (was[key] === s) return;
    was[key] = s;
    draw();
  };

  const render = (m: HomeModel): void => {
    const menu = m.menu;
    when('words', 0, () => {
      logo.draw();
      scene.style.cursor = kind === 'tv' ? 'default' : '';
      qr.setAttribute('aria-label', tr('加入二维码', 'Join QR code'));
      joinHead.textContent = tr('手机扫码，一起玩', 'Scan with your phone to play');
      prev.setAttribute('aria-label', tr('上一关', 'Previous level'));
      next.setAttribute('aria-label', tr('下一关', 'Next level'));
      label(settings, tr('设置', 'Settings'));
      label(trophies, tr('成就', 'Awards'));
      label(chat, tr('表情', 'Emotes'));
      label(back, tr('回桌上', 'Table'), tableName(!!act.table?.ends));
      label(hall, tr('大厅', 'Home'), tr('回大厅', "Back to changle.ca's home page"));
      label(turn, tr('转回竖着', 'Upright'), tr('把画面转回竖着的', 'Turn the picture upright again'));
    });
    // 一个人在每日一关上：点卡片就是榜；平常的大厅里有那一条：右上角都不用再放一个
    const tv = menu.party?.on || menu.chase ? undefined : menu.daily?.on ? menu.daily.today : undefined;
    strip.hidden = !m.strip || !!m.news;
    daily.hidden = !!tv || !strip.hidden;
    when('strip', [m.strip, menu.daily?.name, m.strip && m.people.find((p) => p.me)], () => {
      if (!m.strip) return;
      const mine = m.people.find((p) => p.me);
      const s = todayStrip(m.strip, pickLang(menu.daily?.name ?? { zh: '', en: '' }), mine ? { look: mine.look, color: mine.color } : null);
      strip.className = s.cls;
      strip.replaceChildren(...s.kids);
      strip.setAttribute('aria-label', s.label);
    });
    when('daily', menu.daily?.on, () => label(daily, menu.daily?.on ? tr('今日排行', 'Today') : tr('每日一关', 'Daily'), menu.daily?.on ? tr('今天的排行榜', "Today's board") : tr('每日一关', 'Daily level')));
    const g = menu.gacha;
    gacha.hidden = !g || g.left === 0;
    when('gacha', g, () => {
      if (!g) return;
      label(gacha, tr('扭蛋机', 'Prizes'), tr(`红包扭蛋机：攒了 ${g.coins} 个红包，扭一个要 ${g.price} 个`, `Prizes: ${g.coins} red envelopes, one spin costs ${g.price}`));
      const disc = gacha.querySelector('.disc') as HTMLElement;
      disc.classList.toggle('sun', g.coins >= g.price);
      disc.replaceChildren(icon('gift'), ...(g.coins ? [h('span', { class: 'badge', text: String(g.coins) })] : []));
    });

    const mine = m.people.find((p) => p.me);
    me.hidden = !mine;
    when('me', mine, () => {
      if (!mine) return;
      (me.querySelector('.disc') as HTMLElement).replaceChildren(avatar(mine.look, mine.color, 58), h('span', { class: 'pen' }, icon('shirt')));
      label(me, tr('换装', 'Dress up'));
    });
    bag.hidden = !m.item;
    when('bag', m.item, () => {
      if (!m.item) return;
      (bag.querySelector('.disc') as HTMLElement).replaceChildren(itemArt(m.item));
      label(bag, tr('道具', 'Item'), tr(`带的道具：${itemName(m.item)}，点一下换`, `Your item: ${itemName(m.item)}. Tap to change`));
    });
    const others = m.people.filter((p) => !p.me);
    chat.hidden = !others.length;
    turn.hidden = !m.turned;
    // 别人有几个：横着的窄屏照它收（home.css）
    party.dataset.n = String(others.length);
    when('seats', m.people, () =>
      seats.replaceChildren(
        ...others.map((p) => {
          const s = h('div', { class: p.off ? 'seat off' : 'seat', title: p.off ? tr('掉线了', 'Offline') : p.name }, avatar(p.look, p.color, 48), h('span', { class: 'nm', text: p.name }));
          if (p.team !== undefined) s.append(h('i', { class: `tm t${p.team}` }));
          return s;
        }),
      ),
    );
    const full = m.people.length >= MAX_SEATS;
    invite.hidden = kind === 'tv' || full;
    when('invite', [others.length], () => invite.replaceChildren(icon('invite'), others.length ? tr('邀请', 'Invite') : tr('邀请朋友', 'Invite friends')));
    kb.hidden = kind !== 'tv' || m.keyboard === undefined || (!!m.keys && !menu.players);
    when('kb', m.keyboard, () => kb.replaceChildren(icon('keyboard'), m.keyboard ? tr('键盘退出', 'Keyboard: leave') : tr('键盘也能玩', 'Play with keyboard')));

    const pv = menu.party;
    night.hidden = !pv || (!pv.on && (menu.side !== 'multi' || menu.players < 2));
    const cv = pv?.on ? undefined : menu.chase;
    leaveChase.hidden = !(cv && act.chase) && !tv;
    when('leave', !!cv, () => {
      leaveChase.replaceChildren(icon(cv ? 'climb' : 'map'), h('span', { text: cv ? tr('自己玩', 'Just play') : tr('别的关', 'Levels') }));
      leaveChase.setAttribute('aria-label', cv ? tr('不追了，自己玩', 'Skip the chase and just play') : tr('不玩每日一关了，回到平常的关', 'Leave the daily level and go back to the others'));
    });
    news.hidden = !m.news || !!pv?.on;
    when('news', m.news, () => m.news && news.replaceChildren(avatar(m.news.look, '#ffa53c', 46, 'ava', 'cheer'), h('span', { class: 'tx', text: m.news.text }), icon('right')));
    go.classList.toggle('duo', !night.hidden || !leaveChase.hidden);
    when('night', [pv?.on, !!pv?.at], drawNight);
    card.classList.toggle('night', !!pv?.on);
    card.classList.toggle('chase', !!cv || !!tv?.top);
    card.classList.toggle('today', !!tv);
    when('card', [menu.level, menu.side, menu.mode, menu.tier, menu.holiday, menu.teams, menu.daily?.on, menu.custom?.on, pv?.on ? pv : 0, cv ?? 0, tv ?? 0, mine?.color], () => {
      if (pv?.on) {
        // 派对夜：今晚的五局排在卡片上；打到一半的写打到哪儿、谁领先
        const lead = pv.rows.filter((r) => leaders(pv).includes(r.key)).map((r) => r.name);
        if (kind === 'pad') el.style.setProperty('--bg', `url("${shotUrl('', 'table')}")`);
        card.replaceChildren(
          nightArt(),
          h(
            'span',
            { class: 'tx' },
            h('span', { class: 'what', text: pv.at ? (lead.length ? tr(`打到第 ${pv.at + 1} 局 · ${lead.join('、')} 领先`, `Round ${pv.at + 1} next · ${lead.join(' & ')} ahead`) : tr(`打到第 ${pv.at + 1} 局`, `Round ${pv.at + 1} next`)) : tr('一晚五局，十分钟左右', 'About 10 minutes') }),
            h('span', { class: 'nm', id: 'levelName', text: tr('派对夜', 'Party Night') }),
            plates(pv, 'mini'),
            h('span', { class: 'teach', text: tr('五种玩法混着来，每局记分，最后颁冠军', 'Five different games. Every round scores, and one of you gets the crown') }),
          ),
          icon('right'),
        );
        card.setAttribute('aria-description', tr('点一下，去选单关', 'Tap to pick a single level instead'));
        return;
      }
      const l = menu.level;
      const info = menu.list?.find((x) => x.id === l.id);
      const num = /^(\d+)\. /.exec(l.title?.zh ?? '')?.[1];
      if (kind === 'pad') el.style.setProperty('--bg', `url("${shotUrl(l.id ?? '', info?.world ?? 'table')}")`);
      const pic = shot(l.id ?? '', info?.world ?? 'table', false);
      if (cv) {
        // 来追我：谁在等、他几秒、几个人追过；点一下看榜
        card.replaceChildren(...chaseCard(cv, pic, pickLang(l.name)));
        card.setAttribute('aria-description', tr('点一下，看谁追过', 'Tap to see who has tried'));
        prev.disabled = next.disabled = true;
        return;
      }
      if (tv) {
        // 追今天的第一名：谁在上面、他几秒、自己第几；点一下看榜
        card.replaceChildren(...todayCard(tv, pic, pickLang(l.name), mine?.color ?? '#f28ca6'));
        card.setAttribute('aria-description', tr('点一下，看今天的排行榜', "Tap to see today's board"));
        prev.disabled = next.disabled = true;
        return;
      }
      if (num) pic.append(h('span', { class: 'num', text: num }));
      card.replaceChildren(
        pic,
        h('span', { class: 'tx' }, h('span', { class: 'what', text: whatText(menu) }), h('span', { class: 'nm', id: 'levelName', text: pickLang(l.name) }), starsRow(l.stars), h('span', { class: 'teach', text: pickLang(l.teach) })),
        icon('right'),
      );
      // 念出来的就是卡片上写的字（对着手机说「点茶布起步」才点得到），后面补一句干什么
      card.setAttribute('aria-description', tr('点一下换关', 'Tap to change the level'));
      prev.disabled = l.n <= 1;
      next.disabled = l.n >= l.of;
    });
    const alone = !menu.list || menu.list.length <= 1 || !!pv?.on || !!cv;
    // 手机上点卡片进地图就行，左右两个键只会把关名挤断
    prev.hidden = next.hidden = alone || kind !== 'tv';

    const s = startOf(menu, { ...(m.offline ? { offline: m.offline } : {}), ...(m.busy ? { busy: true } : {}), tv: kind === 'tv', keys: !!m.keys && m.keyboard === false, here: !!m.here });
    startAct = s.act;
    start.disabled = !s.act;
    when('start', s, () => {
      start.className = `key big ${s.act === 'invite' || s.act === 'multi' ? 'sky' : 'sun'}`;
      start.replaceChildren(...(s.ic ? [icon(s.ic)] : []), s.text);
    });
    const lost = m.people.filter((p) => p.off).map((p) => p.name);
    const line =
      kind === 'tv' && lost.length
        ? tr(`${lost.join('、')} 掉线了，等他回来`, `${lost.join(', ')} dropped out. Waiting for them`)
        : m.silent
        ? tr('大屏还没有声音：去点一下大屏', 'The big screen is silent: go and tap it once')
        : s.act === 'keys' || s.act === 'here'
        ? tr('或者用手机扫码，几个人一起玩', 'Or scan the code with your phones to play together')
        : kind === 'tv' && m.keyboard && menu.players === 1
        ? tr('按回车也能开始', 'Or press Enter')
        : kind === 'tv' && menu.players
        ? tr(`${menu.players} 个人到了，谁的手机上按「开始」都行`, `${menu.players} in. Anyone can press Start on their phone`)
        : kind !== 'tv' && menu.players > 1 && s.act === 'start'
          ? tr('谁按都行，大家一起开始', 'Anyone can press it. Everyone starts together')
          : '';
    if (why.textContent !== line) why.textContent = line;
    why.classList.toggle('hey', !!m.silent);

    if (join) {
      when('qr', [m.qr], () => (qr.innerHTML = m.qr ?? ''));
      when('code', m.code, () => tiles.replaceChildren(...[...(m.code || '····')].map((c) => h('i', { text: c }))));
      when('url', m.url, () => (joinUrl.textContent = tr(`或者打开 ${m.url ?? ''}`, `or open ${m.url ?? ''}`)));
    }
  };
  onLang(() => last && render(last));

  return {
    el,
    chat,
    scene: () => {
      if (el.hidden) return null;
      const b = localBox(scene);
      return { left: b.x, top: b.y, width: b.w, height: b.h };
    },
    set(m) {
      last = m;
      if (!m) {
        el.hidden = true;
        return;
      }
      render(m);
      if (el.hidden) {
        el.hidden = false;
        // 每次回到大厅，几块东西弹一下
        el.classList.remove('enter');
        void el.offsetWidth;
        el.classList.add('enter');
      }
      // 电视局的手柄：没有画面，中间放自己的糯米团
      if (kind === 'pad') {
        const mine = m.people.find((p) => p.me);
        when('big', mine, () => mine && scene.replaceChildren(avatar(mine.look, mine.color, 300)));
      }
    },
  };
}
